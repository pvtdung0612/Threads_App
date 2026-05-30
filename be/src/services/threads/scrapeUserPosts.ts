import {
  createThreadsScrapeSession,
  extractPostsFromDom,
  mergeIntoMap,
  normalizeThreadsUsername,
  slowScroll
} from './threadsSession.js';
import { analyzeUserPosts } from './analyzeUserPosts.js';
import { buildDashboardAnalytics } from './dashboardAnalytics.js';
import type { ThreadPost, ThreadPostMap } from '../../types/post.js';

const PROFILE_URL = (u: string) => `https://www.threads.net/@${encodeURIComponent(u)}`;

export interface ScrapeUserPostsOptions {
  limit?: number;
  timeoutMs?: number;
  headless?: boolean;
  storageStatePath?: string;
  outboundLogContext?: string | null;
}

export type ScrapeUserPostsResult = {
  items: ThreadPost[];
  analysis: ReturnType<typeof analyzeUserPosts>;
  dashboard: ReturnType<typeof buildDashboardAnalytics>;
  warnings: string[];
  debug: {
    username: string;
    profileUrl?: string;
    graphqlHits: number;
    usedStorageState: boolean;
    mergedBeforeFilter?: number;
  };
};

/**
 * Mở profile @user, cuộn, gom bài (GraphQL + DOM), chỉ giữ bài của đúng user.
 */
export async function scrapeUserPosts(
  rawUsername: string,
  options: ScrapeUserPostsOptions = {}
): Promise<ScrapeUserPostsResult> {
  const username = normalizeThreadsUsername(rawUsername);
  if (!username) {
    return {
      items: [],
      analysis: analyzeUserPosts([]),
      dashboard: buildDashboardAnalytics([]),
      warnings: ['Username / user id trống sau khi chuẩn hóa.'],
      debug: { username: '', graphqlHits: 0, usedStorageState: false }
    };
  }

  const limit = Math.min(Math.max(Number(options.limit) || 25, 1), 60);
  const timeoutMs = Math.min(Math.max(Number(options.timeoutMs) || 60000, 15000), 120000);
  const headless = options.headless !== false;

  const session = await createThreadsScrapeSession({
    headless,
    storageStatePath: options.storageStatePath,
    outboundLogContext: options.outboundLogContext
  });
  const { page, graphqlMap, warnings, usedStorageState, dispose } = session;

  try {
    await page.goto(PROFILE_URL(username), { waitUntil: 'load', timeout: timeoutMs });

    try {
      await page.waitForSelector('a[href*="/post/"], div[role="main"]', {
        timeout: Math.min(25000, timeoutMs)
      });
    } catch {
      warnings.push(
        'Không thấy feed profile kịp — có thể user không tồn tại, private, hoặc cần đăng nhập (THREADS_STORAGE_STATE).'
      );
    }

    await slowScroll(page, 14);
    await new Promise((r) => setTimeout(r, 1500));

    const domItems = await extractPostsFromDom(page, limit * 2);
    const merged: ThreadPostMap = new Map();

    for (const [, v] of graphqlMap) mergeIntoMap(merged, v);
    for (const item of domItems) mergeIntoMap(merged, item);

    const unameLower = username.toLowerCase();
    const items = Array.from(merged.values())
      .filter((p) => String(p.author_username || '').toLowerCase() === unameLower)
      .slice(0, limit);

    if (items.length === 0 && merged.size > 0) {
      warnings.push(
        `Tìm thấy ${merged.size} link bài nhưng không khớp @${username} — có thể DOM lẫn bài repost/ghim. Thử tăng scroll hoặc kiểm tra đúng handle.`
      );
    }

    if (items.length === 0) {
      warnings.push('Không có bài nào sau lọc. Thử THREADS_STORAGE_STATE hoặc USE_SYSTEM_CHROME=true.');
    }

    const analysis = analyzeUserPosts(items);
    const dashboard = buildDashboardAnalytics(items);

    return {
      items,
      analysis,
      dashboard,
      warnings,
      debug: {
        username,
        profileUrl: PROFILE_URL(username),
        graphqlHits: graphqlMap.size,
        usedStorageState: usedStorageState,
        mergedBeforeFilter: merged.size
      }
    };
  } finally {
    await dispose();
  }
}
