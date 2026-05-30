import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';
import type { Page } from 'playwright';
import type { ThreadPost, ThreadPostMap } from '../../types/post.js';
import { logThreadsOutboundRequest } from '../logCurl/index.js';

export function normalizePostUrl(permalink: string): string {
  let u = permalink.trim();
  if (u.startsWith('/')) u = `https://www.threads.net${u}`;
  if (!u.startsWith('http')) u = `https://www.threads.net/${u}`;
  return u.split('?')[0].split('#')[0];
}

export function mergeIntoMap(map: ThreadPostMap, post: Partial<ThreadPost> & { postId: string }): void {
  if (!post?.postId) return;
  const normalizeCardKind = (k: string | undefined): NonNullable<ThreadPost['card_kind']> =>
    k === 'repost' || k === 'quote' ? k : 'post';
  const pickCardKind = (
    inc: NonNullable<ThreadPost['card_kind']>,
    ex: ThreadPost['card_kind'] | undefined
  ): NonNullable<ThreadPost['card_kind']> => {
    if (inc !== 'post') return inc;
    if (ex && ex !== 'post') return ex;
    return 'post';
  };
  const text = String(post.text || '').replace(/\s+/g, ' ').trim();
  const content = String(post.content ?? '').replace(/\s+/g, ' ').trim();
  const snippet = String(post.snippet || content || text)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 320);
  const incomingImages = Array.isArray(post.images) ? post.images.filter((u) => typeof u === 'string') : [];
  const incoming = {
    postId: post.postId,
    author_username: post.author_username,
    author_avatar_url: post.author_avatar_url ?? null,
    url: post.url,
    text: text.slice(0, 6000),
    content: content.slice(0, 6000),
    posted_at: post.posted_at ?? null,
    like_count: post.like_count ?? null,
    comment_count: post.comment_count ?? null,
    repost_count: post.repost_count ?? null,
    share_count: post.share_count ?? null,
    snippet,
    images: incomingImages.slice(0, 24),
    card_kind: normalizeCardKind(post.card_kind),
    quoted_post_id: post.quoted_post_id ?? null,
    quoted_author_username: post.quoted_author_username ?? null,
    quoted_url: post.quoted_url ?? null,
    quoted_snippet: post.quoted_snippet ?? null,
    source: post.source || 'unknown'
  };
  const mergeImages = (a: string[] | undefined, b: string[] | undefined): string[] => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const u of [...(a || []), ...(b || [])]) {
      if (typeof u !== 'string' || !u.startsWith('http')) continue;
      const key = u.split('?')[0];
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(u);
      if (out.length >= 24) break;
    }
    return out;
  };
  const existing = map.get(post.postId);
  if (!existing) {
    map.set(post.postId, incoming);
    return;
  }
  const pickLonger = (a: unknown, b: unknown): string =>
    String(b || '').length > String(a || '').length ? String(b || '') : String(a || '');
  const merged = {
    postId: post.postId,
    author_username: incoming.author_username || existing.author_username,
    author_avatar_url: incoming.author_avatar_url || existing.author_avatar_url || null,
    url: incoming.url || existing.url,
    text: pickLonger(existing.text, incoming.text).slice(0, 6000),
    content: pickLonger(existing.content, incoming.content).slice(0, 6000),
    posted_at: incoming.posted_at || existing.posted_at,
    like_count: incoming.like_count ?? existing.like_count,
    comment_count: incoming.comment_count ?? existing.comment_count,
    repost_count: incoming.repost_count ?? existing.repost_count,
    share_count: incoming.share_count ?? existing.share_count,
    snippet: pickLonger(
      existing.snippet,
      incoming.snippet || String(pickLonger(existing.content, incoming.content)).slice(0, 320)
    ).slice(0, 320),
    images: mergeImages(existing.images, incoming.images),
    card_kind: pickCardKind(incoming.card_kind, existing.card_kind),
    quoted_post_id: incoming.quoted_post_id || existing.quoted_post_id || null,
    quoted_author_username: incoming.quoted_author_username || existing.quoted_author_username || null,
    quoted_url: incoming.quoted_url || existing.quoted_url || null,
    quoted_snippet: (() => {
      const qs = pickLonger(existing.quoted_snippet, incoming.quoted_snippet).slice(0, 400).trim();
      return qs || null;
    })(),
    source:
      existing.source === incoming.source ? incoming.source : `${existing.source}+${incoming.source}`
  };
  map.set(post.postId, merged);
}

/** Gom URL ảnh từ node JSON Graph (image_versions2, carousel, display_url). */
function extractImageUrlsFromGraphNode(root: unknown): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();
  const add = (u: string) => {
    if (typeof u !== 'string' || !u.startsWith('http')) return;
    if (/rsrc\.php|\/emoji\//i.test(u)) return;
    const k = u.split('?')[0];
    if (seen.has(k)) return;
    seen.add(k);
    urls.push(u);
  };
  const walk = (o: any, d: number): void => {
    if (!o || d > 8 || urls.length >= 24) return;
    if (Array.isArray(o)) {
      for (const x of o) walk(x, d + 1);
      return;
    }
    if (typeof o !== 'object') return;
    if (typeof o.display_url === 'string') add(o.display_url);
    if (typeof o.url === 'string' && /\.(jpg|jpeg|webp|png|gif)(\?|$)/i.test(o.url)) add(o.url);
    const cand = o.image_versions2?.candidates;
    if (Array.isArray(cand)) {
      for (const c of cand) {
        if (c?.url) add(c.url);
      }
    }
    for (const v of Object.values(o)) {
      if (v && typeof v === 'object') walk(v, d + 1);
    }
  };
  walk(root, 0);
  return urls.slice(0, 24);
}

export function extractPostsFromGraphJson(root: unknown): ThreadPostMap {
  const map: ThreadPostMap = new Map();
  const visit = (obj: any): void => {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj)) {
      for (const x of obj) visit(x);
      return;
    }
    const permalinks = [obj.permalink, obj.url, obj.post?.permalink, obj.media?.permalink].filter(
      (s) => typeof s === 'string' && s.includes('/post/')
    );
    for (const permalink of permalinks) {
      const m = permalink.match(/@([^/]+)\/post\/([^/?#]+)/);
      if (!m) continue;
      const text =
        obj.text ||
        (typeof obj.caption === 'string' ? obj.caption : obj.caption?.text) ||
        obj.body?.text ||
        '';
      const images = extractImageUrlsFromGraphNode(obj);
      mergeIntoMap(map, {
        postId: m[2],
        author_username: m[1],
        url: normalizePostUrl(permalink),
        text,
        images,
        source: 'graphql'
      });
      break;
    }
    for (const v of Object.values(obj)) visit(v);
  };
  visit(root);
  return map;
}

let domExtractPageExpression: string | null = null;

/** Biểu thức gửi page.evaluate — đọc từ .txt để tsx/esbuild không chèn __name() vào chuỗi. */
function getDomExtractPageExpression(): string {
  if (domExtractPageExpression === null) {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    domExtractPageExpression = fs
      .readFileSync(path.join(dir, 'extractPostsFromDom.pageExpression.txt'), 'utf8')
      .trim();
  }
  return domExtractPageExpression;
}

export function extractPostsFromDom(page: Page, max: number): Promise<ThreadPost[]> {
  const expr = getDomExtractPageExpression();
  const n = Number.isFinite(max) ? Math.max(0, Math.floor(max)) : 0;
  /* Chuỗi `(limit)=>{...}` chỉ tạo function trong page — không serialize được → undefined.
   * Bọc IIFE gọi ngay và trả mảng JSON-serializable. */
  const wrapped =
    '(() => { const __pwDomFn = ' + expr + '; return __pwDomFn(' + JSON.stringify(n) + '); })()';
  return page.evaluate(wrapped);
}

export async function slowScroll(page: Page, rounds = 10): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    await page.mouse.wheel(0, 850);
    await new Promise((r) => setTimeout(r, 500));
  }
}

export interface ThreadsScrapeSessionOptions {
  headless?: boolean;
  storageStatePath?: string;
  outboundLogContext?: string | null;
}

export interface ThreadsScrapeSession {
  page: Page;
  graphqlMap: ThreadPostMap;
  warnings: string[];
  usedStorageState: boolean;
  dispose: () => Promise<void>;
}

export async function createThreadsScrapeSession(
  options: ThreadsScrapeSessionOptions = {}
): Promise<ThreadsScrapeSession> {
  const headless = options.headless !== false;
  const storagePath = options.storageStatePath || process.env.THREADS_STORAGE_STATE;
  let storageState = undefined;
  const warnings: string[] = [];

  if (storagePath) {
    const abs = path.isAbsolute(storagePath) ? storagePath : path.resolve(process.cwd(), storagePath);
    if (fs.existsSync(abs)) storageState = abs;
    else warnings.push(`Không tìm thấy file THREADS_STORAGE_STATE: ${storagePath}`);
  }

  const useSystemChrome = String(process.env.USE_SYSTEM_CHROME || '').toLowerCase() === 'true';

  const browser = await chromium.launch({
    headless,
    channel: useSystemChrome ? 'chrome' : undefined,
    args: ['--disable-blink-features=AutomationControlled']
  });

  const context = await browser.newContext({
    storageState,
    locale: 'vi-VN',
    viewport: { width: 1366, height: 900 },
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    javaScriptEnabled: true,
    bypassCSP: true
  });

  await context.addInitScript({
    content: `(() => {
      try {
        Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
      } catch {
        /* ignore */
      }
    })();`
  });

  const page = await context.newPage();
  const graphqlMap: ThreadPostMap = new Map();

  const outboundCtx = options.outboundLogContext || null;
  const rawCap = String(process.env.OUTBOUND_LOG_MAX ?? '').trim();
  const outboundCap =
    rawCap === '0'
      ? Number.MAX_SAFE_INTEGER
      : Math.max(0, Math.min(5000, Number(rawCap) || 800));
  let outboundLogged = 0;
  page.on('request', (request) => {
    if (outboundLogged >= outboundCap) return;
    if (logThreadsOutboundRequest(request, outboundCtx)) outboundLogged += 1;
  });

  page.on('response', async (response) => {
    const u = response.url();
    if (!u.includes('graphql')) return;
    try {
      const ct = (response.headers()['content-type'] || '').toLowerCase();
      if (!ct.includes('json')) return;
      const json = await response.json();
      const extracted = extractPostsFromGraphJson(json);
      for (const [, v] of extracted) mergeIntoMap(graphqlMap, v);
    } catch {
      /* ignore */
    }
  });

  async function dispose() {
    await context.close();
    await browser.close();
  }

  return {
    page,
    graphqlMap,
    warnings,
    usedStorageState: Boolean(storageState),
    dispose
  };
}

export function normalizeThreadsUsername(input: unknown): string {
  return String(input || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/\s+/g, '');
}
