import {
  createThreadsScrapeSession,
  extractPostsFromDom,
  mergeIntoMap,
  slowScroll
} from './threadsSession.js';
import type { ThreadPost, ThreadPostMap } from '../../types/post.js';

export interface ThreadsSearchScrapeOptions {
  limit?: number;
  timeoutMs?: number;
  headless?: boolean;
  storageStatePath?: string;
  outboundLogContext?: string | null;
}

/** Ưu tiên .net (trùng bundle web app Meta hay dùng). */
const SEARCH_URLS: ((q: string) => string)[] = [
  (q) => `https://www.threads.net/search?q=${encodeURIComponent(q)}`,
  (q) => `https://www.threads.com/search?q=${encodeURIComponent(q)}`
];

/**
 * Mở trang search Threads, bắt GraphQL + DOM. Search Meta thường cần đăng nhập — dùng THREADS_STORAGE_STATE.
 */
export async function scrapeThreadsSearch(
  query: string,
  options: ThreadsSearchScrapeOptions = {}
): Promise<{
  items: ThreadPost[];
  warnings: string[];
  debug: { graphqlHits: number; usedStorageState: boolean };
}> {
  const limit = Math.min(Math.max(Number(options.limit) || 20, 1), 50);
  const timeoutMs = Math.min(Math.max(Number(options.timeoutMs) || 60000, 15000), 120000);
  const headless = options.headless !== false;

  const session = await createThreadsScrapeSession({
    headless,
    storageStatePath: options.storageStatePath,
    outboundLogContext: options.outboundLogContext
  });

  const { page, graphqlMap, warnings, usedStorageState, dispose } = session;

  const useSystemChrome = String(process.env.USE_SYSTEM_CHROME || '').toLowerCase() === 'true';

  try {
    const url = SEARCH_URLS[0](query);
    await page.goto(url, { waitUntil: 'load', timeout: timeoutMs });

    try {
      await page.waitForSelector('a[href*="/post/"], div[role="main"]', {
        timeout: Math.min(25000, timeoutMs)
      });
    } catch {
      warnings.push(
        'Không thấy feed/link bài kịp thời — Threads có thể yêu cầu đăng nhập. Xuất storage state sau khi login: xem README (THREADS_STORAGE_STATE).'
      );
    }

    await slowScroll(page, 12);
    await new Promise((r) => setTimeout(r, 1500));

    const domItems = await extractPostsFromDom(page, limit);
    const merged: ThreadPostMap = new Map();

    for (const [, v] of graphqlMap) mergeIntoMap(merged, v);
    for (const item of domItems) mergeIntoMap(merged, item);

    let items = Array.from(merged.values()).slice(0, limit);

    if (items.length === 0 && SEARCH_URLS.length > 1) {
      const fallback = SEARCH_URLS[1](query);
      await page.goto(fallback, { waitUntil: 'load', timeout: Math.min(timeoutMs, 40000) });
      await slowScroll(page, 8);
      await new Promise((r) => setTimeout(r, 1200));
      const dom2 = await extractPostsFromDom(page, limit);
      for (const item of dom2) mergeIntoMap(merged, item);
      items = Array.from(merged.values()).slice(0, limit);
      if (items.length === 0) {
        warnings.push('Đã thử threads.net và threads.com — vẫn không có bài.');
      }
    }

    if (items.length === 0 && !usedStorageState) {
      warnings.push(
        'Gợi ý: đăng nhập Threads trong Chrome, dùng Playwright codegen hoặc script export `storageState.json`, rồi đặt THREADS_STORAGE_STATE trong be/.env.'
      );
    }

    if (items.length === 0 && useSystemChrome === false) {
      warnings.push('Thử USE_SYSTEM_CHROME=true (dùng Chrome cài trên máy) để giảm tỷ lệ bị chặn headless.');
    }

    return { items, warnings, debug: { graphqlHits: graphqlMap.size, usedStorageState } };
  } finally {
    await dispose();
  }
}
