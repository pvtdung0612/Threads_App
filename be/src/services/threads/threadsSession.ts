import fs from 'fs';
import path from 'path';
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

export function extractPostsFromDom(page: Page, max: number): Promise<ThreadPost[]> {
  /* Chỉ dùng const/arrow bên trong: tsx/esbuild chèn __name() cho `function` declaration;
   * Playwright serialize hàm sang browser → ReferenceError: __name is not defined. */
  return page.evaluate((limit) => {
    const rePath = /@([^/]+)\/post\/([^/?#]+)/;

    const parseEngagementToken = (tok: string): number | null => {
      const t = String(tok || '').trim();
      if (!/^[\d.,]+[KkMm]?$/.test(t)) return null;
      let mult = 1;
      let s = t;
      const up = t.toUpperCase();
      if (up.endsWith('K')) {
        mult = 1000;
        s = t.slice(0, -1).trim();
      } else if (up.endsWith('M')) {
        mult = 1e6;
        s = t.slice(0, -1).trim();
      }
      const hasComma = s.includes(',');
      const hasDot = s.includes('.');
      let n;
      if (hasComma && hasDot) {
        n = parseFloat(s.replace(/\./g, '').replace(',', '.'));
      } else if (hasComma && /^\d+,\d{1,2}$/.test(s)) {
        n = parseFloat(s.replace(',', '.'));
      } else if (hasComma) {
        n = parseFloat(s.replace(/,/g, ''));
      } else {
        n = parseFloat(s.replace(/\./g, ''));
      }
      if (!Number.isFinite(n) || n < 0) return null;
      return Math.round(n * mult);
    };

    const isEngagementTailToken = (tok: string): boolean => parseEngagementToken(tok) !== null;

    const stripTrailingEngagementTokens = (parts: string[]) => {
      const out = [...parts];
      const tail: string[] = [];
      while (out.length) {
        const last = out[out.length - 1]!;
        if (!isEngagementTailToken(last)) break;
        tail.unshift(out.pop()!);
      }
      if (tail.length > 6) {
        return { bodyTokens: [...out, ...tail], rawStats: [] };
      }
      return { bodyTokens: out, rawStats: tail };
    };

    /** Tách innerText card Threads: user, ngày, nội dung, số like / comment / (repost) / share ở cuối. */
    const parseDomCard = (fullRaw: string, author_username: string) => {
      const full = String(fullRaw || '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!full) {
        return {
          text: '',
          content: '',
          posted_at: null,
          like_count: null,
          comment_count: null,
          repost_count: null,
          share_count: null,
          snippet: ''
        };
      }
      let rest = full;
      const userEsc = author_username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const leadUser = new RegExp(`^${userEsc}\\s+`);
      if (leadUser.test(rest)) rest = rest.replace(leadUser, '').trim();

      let posted_at = null;
      const absM = rest.match(/^(\d{1,2}\/\d{1,2}\/\d{4})\s+/);
      if (absM) {
        posted_at = absM[1];
        rest = rest.slice(absM[0].length).trim();
      } else {
        const rels = [
          /^(\d+\s+ngày)\s+/i,
          /^(\d+\s+giờ)\s+/i,
          /^(\d+\s+phút)\s+/i,
          /^(\d+\s+tuần)\s+/i,
          /^(Hôm qua|Hôm kia)\s+/i
        ];
        for (const re of rels) {
          const m = rest.match(re);
          if (m) {
            posted_at = m[1];
            rest = rest.slice(m[0].length).trim();
            break;
          }
        }
      }

      const tokens = rest.split(/\s+/).filter(Boolean);
      const { bodyTokens, rawStats } = stripTrailingEngagementTokens(tokens);
      const nums = rawStats.map((t) => parseEngagementToken(t)).filter((x) => x !== null);
      let like_count = null;
      let comment_count = null;
      let repost_count = null;
      let share_count = null;
      if (nums.length === 1) {
        like_count = nums[0];
      } else if (nums.length === 2) {
        like_count = nums[0];
        comment_count = nums[1];
      } else if (nums.length === 3) {
        like_count = nums[0];
        comment_count = nums[1];
        share_count = nums[2];
      } else if (nums.length >= 4) {
        like_count = nums[0];
        comment_count = nums[1];
        repost_count = nums[2];
        share_count = nums[3];
      }

      const content = bodyTokens.join(' ').trim();
      const text = full.slice(0, 6000);
      const sn = (content || full).slice(0, 320);
      return {
        text,
        content: content.slice(0, 6000),
        posted_at,
        like_count,
        comment_count,
        repost_count,
        share_count,
        snippet: sn
      };
    };

    const collectImagesFromArticle = (article: Element | null, maxn: number): string[] => {
      if (!article || !article.querySelectorAll) return [];
      const seen = new Set<string>();
      const out: string[] = [];
      const imgs = Array.from(article.querySelectorAll('img[src], img[srcset]'));
      for (const img of imgs) {
        const el = img as HTMLImageElement;
        let u = el.getAttribute('src') || '';
        if (!u || u.startsWith('data:') || u.startsWith('blob:')) continue;
        if (u.startsWith('//')) u = 'https:' + u;
        if (u.startsWith('/')) u = 'https://www.threads.net' + u;
        if (!/^https?:\/\//i.test(u)) continue;
        if (/rsrc\.php|twemoji|\/emoji\//i.test(u)) continue;
        const w =
          Number(el.getAttribute('width')) || el.naturalWidth || el.width || 0;
        const h =
          Number(el.getAttribute('height')) || el.naturalHeight || el.height || 0;
        if (w > 0 && h > 0 && w < 36 && h < 36) continue;
        const key = u.split('?')[0];
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(u);
        if (out.length >= maxn) break;
      }
      return out.slice(0, maxn);
    };

    const anchors = Array.from(document.querySelectorAll('a[href*="/post/"]'));
    const byPostId = new Map();

    for (const a of anchors) {
      let href = a.getAttribute('href') || '';
      if (href.startsWith('/')) href = `https://www.threads.net${href}`;
      const m = href.match(rePath);
      if (!m) continue;
      const author_username = m[1];
      const postId = m[2];
      if (byPostId.has(postId)) continue;

      let article =
        a.closest('article') ||
        a.closest('[role="article"]') ||
        a.closest('[data-pressable-container]');

      if (!article) {
        let p = a.parentElement;
        for (let i = 0; i < 14 && p; i++, p = p.parentElement) {
          if (p.tagName === 'ARTICLE' || p.getAttribute('role') === 'article') {
            article = p;
            break;
          }
        }
      }

      let rawInner = '';
      if (article) rawInner = (article.innerText || '').replace(/\s+/g, ' ').trim();
      else {
        let w = a.parentElement;
        for (let i = 0; i < 6 && w; i++, w = w.parentElement) {
          const t = (w.innerText || '').replace(/\s+/g, ' ').trim();
          if (t.length > rawInner.length) rawInner = t;
        }
      }

      const parsed = parseDomCard(rawInner, author_username);
      const cleanUrl = href.split('?')[0].split('#')[0];
      const images = collectImagesFromArticle(article, 18);
      byPostId.set(postId, {
        postId,
        author_username,
        url: cleanUrl.startsWith('http') ? cleanUrl : `https://www.threads.net${cleanUrl}`,
        text: parsed.text,
        content: parsed.content,
        posted_at: parsed.posted_at,
        like_count: parsed.like_count,
        comment_count: parsed.comment_count,
        repost_count: parsed.repost_count,
        share_count: parsed.share_count,
        snippet: parsed.snippet,
        images,
        source: 'dom'
      });

      if (byPostId.size >= limit) break;
    }

    return Array.from(byPostId.values());
  }, max);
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

  await context.addInitScript(() => {
    try {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    } catch {
      /* ignore */
    }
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
