/**
 * Phân tích thống kê đơn giản từ nội dung text đã scrape (heuristic, không đảm bảo khớp số like thật trên Threads).
 */
import type { ThreadPost } from '../../types/post.js';

export interface UserPostsAnalysis {
  postCount: number;
  totalCharacters: number;
  totalWords: number;
  averageCharsPerPost: number;
  averageWordsPerPost: number;
  uniqueHashtags: number;
  topHashtags: { tag: string; count: number }[];
  postsContainingUrls: number;
}

export function analyzeUserPosts(items: unknown): UserPostsAnalysis {
  const posts: ThreadPost[] = Array.isArray(items) ? (items as ThreadPost[]) : [];
  const texts = posts.map((p) => String(p.content || p.text || p.snippet || ''));

  let totalChars = 0;
  let totalWords = 0;
  const hashtagCounts = new Map<string, number>();

  for (const t of texts) {
    totalChars += t.length;
    totalWords += t.split(/\s+/).filter(Boolean).length;
    const m = t.matchAll(/#([\p{L}\p{N}_]+)/gu);
    for (const h of m) {
      const tag = h[1].toLowerCase();
      hashtagCounts.set(tag, (hashtagCounts.get(tag) || 0) + 1);
    }
  }

  const topHashtags = [...hashtagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([tag, count]) => ({ tag, count }));

  const withLinks = texts.filter((t) => /https?:\/\//i.test(t)).length;

  return {
    postCount: posts.length,
    totalCharacters: totalChars,
    totalWords,
    averageCharsPerPost: posts.length ? Math.round(totalChars / posts.length) : 0,
    averageWordsPerPost: posts.length ? Math.round((totalWords / posts.length) * 10) / 10 : 0,
    uniqueHashtags: hashtagCounts.size,
    topHashtags,
    postsContainingUrls: withLinks
  };
}
