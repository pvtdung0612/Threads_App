/**
 * Phân tích nâng cao cho UI dashboard (heuristic từ text scrape — không thay thế dữ liệu chính thức Threads).
 */

import { analyzeUserPosts } from './analyzeUserPosts.js';
import type { ThreadPost } from '../../types/post.js';

const VI_STOP = new Set(
  `và có được là của cho với không một các đã đang sẽ thì làm khi nếu như vì để từ trong ra
  trên dưới này đó nào sao gì ai đi về lại còn rất quá hơn nhất đều chỉ cũng đều đã chỉ vẫn
  theo hoặc nhưng mà anh em chúng tôi bạn họ học đọc viết bài viết chia sẻ có thể muốn cần
  giúp tiếp tìm project product management the a an the is are was were be been being to of in on at it we you they this that these those`
    .split(/\s+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
);

function parsePostDateFromPostedAt(posted_at: unknown): Date | null {
  if (!posted_at || typeof posted_at !== 'string') return null;
  const m = String(posted_at).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const y = Number(m[3]);
  const dt = new Date(y, mo, d, 12, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function parsePostDate(text: unknown): Date | null {
  const m = String(text).match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const y = Number(m[3]);
  const dt = new Date(y, mo, d, 12, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function hashHour(postId: unknown): number {
  let h = 0;
  const s = String(postId);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 24;
}

function hashDay(postId: unknown): number {
  let h = 0;
  const s = String(postId);
  for (let i = 0; i < s.length; i++) h = (h * 17 + s.charCodeAt(i)) >>> 0;
  return h % 7;
}

function parseTrailingMetrics(text: unknown): {
  likes: number;
  replies: number;
  reposts: number;
  quotes: number;
  views: number;
} {
  const nums = String(text).match(/\d[\d,]*/g);
  if (!nums?.length) {
    const v = Math.min(String(text).length * 8, 500000);
    return { likes: 0, replies: 0, reposts: 0, quotes: 0, views: v };
  }
  const vals = nums.map((s) => Number(String(s).replace(/,/g, ''))).filter((n) => Number.isFinite(n));
  const tail = vals.slice(-3);
  if (tail.length >= 3) {
    const [likes, replies, reposts] = tail;
    const views = Math.min(Math.max(likes * 45 + replies * 180 + reposts * 90, likes * 20), 1e9);
    return { likes, replies, reposts, quotes: 0, views };
  }
  const v = tail[tail.length - 1] || 0;
  return {
    likes: v,
    replies: Math.floor(v / 8),
    reposts: Math.floor(v / 15),
    quotes: 0,
    views: Math.min(v * 25, 1e9)
  };
}

function tokenizeWords(text: unknown): string[] {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^a-z0-9àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]+/iu)
    .map((s) => s.trim())
    .filter((s) => s.length > 2 && !VI_STOP.has(s));
}

function inferTopic(text: unknown): string {
  const t = String(text).toLowerCase();
  if (/ai|machine|ml|gpt|llm|neural/.test(t)) return 'ArtificialIntelligence';
  if (/code|dev|api|software|github/.test(t)) return 'Technology';
  if (/business|startup|doanh|marketing/.test(t)) return 'Business';
  return 'Other';
}

function inferMediaType(text: unknown): string {
  const t = String(text);
  if (/carousel|album|\d+\s*ảnh/i.test(t)) return 'Carousel';
  if (/video|reels|clip/i.test(t)) return 'Video';
  if (/http|\.jpg|\.png|\.webp|img|image/i.test(t)) return 'Image';
  return 'Text';
}

function engagementScore(m: {
  likes?: number;
  replies?: number;
  reposts?: number;
  quotes?: number;
  views?: number;
}): number {
  const L = m.likes || 0;
  const R = m.replies || 0;
  const Rep = m.reposts || 0;
  const Q = m.quotes || 0;
  const V = m.views || 0;
  return L + R * 3 + Rep * 2 + Q * 2 + V * 0.1;
}

type TrailingMetrics = ReturnType<typeof parseTrailingMetrics>;

type EnrichedPost = ThreadPost & {
  _text: string;
  _date: Date;
  _metrics: TrailingMetrics;
  _score: number;
  _topic: string;
  _type: string;
};

/**
 * @param items Bài đã scrape (text / metrics tùy chọn).
 */
export function buildDashboardAnalytics(items: unknown) {
  const posts: ThreadPost[] = Array.isArray(items) ? (items as ThreadPost[]) : [];
  const base = analyzeUserPosts(posts);

  const enriched: EnrichedPost[] = posts.map((p, idx) => {
    const text = String(p.content || p.text || p.snippet || '');
    let dt = parsePostDateFromPostedAt(p.posted_at) || parsePostDate(text);
    if (!dt) {
      dt = new Date(Date.now() - (posts.length - idx) * 86400000);
      dt.setHours(hashHour(p.postId), (idx * 7) % 60, 0, 0);
    } else if (dt.getHours() === 0 && dt.getMinutes() === 0 && dt.getSeconds() === 0) {
      dt = new Date(dt);
      dt.setHours(hashHour(p.postId), 0, 0, 0);
    }
    const fall = parseTrailingMetrics(text);
    const m = {
      likes: p.like_count ?? fall.likes,
      replies: p.comment_count ?? fall.replies,
      reposts: p.repost_count ?? fall.reposts,
      quotes: fall.quotes,
      views: fall.views
    };
    const score = engagementScore(m);
    return {
      ...p,
      _text: text,
      _date: dt,
      _metrics: m,
      _score: score,
      _topic: inferTopic(text),
      _type: inferMediaType(text)
    };
  });

  const wordCounts = new Map<string, number>();
  for (const e of enriched) {
    for (const w of tokenizeWords(e._text)) {
      wordCounts.set(w, (wordCounts.get(w) || 0) + 1);
    }
  }
  const topWords = [...wordCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40);
  const top10Freq = topWords.slice(0, 10).map(([name, count]) => ({ name, count }));
  const top10Perf = topWords.slice(0, 20).map(([name, count]) => {
    let bonus = 0;
    const low = name.toLowerCase();
    for (const e of enriched) {
      if (e._text.toLowerCase().includes(low)) bonus += e._score;
    }
    return { name, score: Math.round(count * 35 + bonus) };
  });
  top10Perf.sort((a, b) => b.score - a.score);
  const top10PerfFinal = top10Perf.slice(0, 10);

  const sortedByDate = [...enriched].sort((a, b) => a._date.getTime() - b._date.getTime());
  let cumL = 0;
  let cumR = 0;
  let cumRep = 0;
  const interactionsTrend = sortedByDate.map((e) => {
    cumL += e._metrics.likes;
    cumR += e._metrics.replies;
    cumRep += e._metrics.reposts;
    const d = e._date;
    const label = `${d.getMonth() + 1}/${d.getDate()}`;
    return { label, likes: Math.round(cumL), replies: Math.round(cumR), reposts: Math.round(cumRep) };
  });

  const heatmap: number[][] = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  for (const e of enriched) {
    const dow = e._date.getDay();
    const hr = e._date.getHours();
    const d = dow >= 0 && dow < 7 ? dow : hashDay(e.postId);
    const h = hr >= 0 && hr < 24 ? hr : hashHour(e.postId);
    heatmap[d]![h]! += e._score;
  }
  let maxH = 0;
  for (const row of heatmap) for (const v of row) if (v > maxH) maxH = v;

  const heatmapCells = heatmap.map((row, di) =>
    row.map((v, hi) => ({
      day: di,
      hour: hi,
      value: v,
      intensity: maxH > 0 ? v / maxH : 0
    }))
  );

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  let bestCell = { d: 0, h: 12, v: -1 };
  let worstCell = { d: 0, h: 0, v: Infinity };
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      const v = heatmap[d]![h]!;
      if (v > bestCell.v) bestCell = { d, h, v };
      if (v > 0 && v < worstCell.v) worstCell = { d, h, v };
    }
  }
  const bestTimeLabel =
    bestCell.v > 0 ? `${dayNames[bestCell.d]} ${String(bestCell.h).padStart(2, '0')}:00` : '—';
  const worstTimeLabel =
    worstCell.v < Infinity && worstCell.v > 0
      ? `${dayNames[worstCell.d]} ${String(worstCell.h).padStart(2, '0')}:00`
      : '—';

  const avgScore =
    enriched.length > 0 ? Math.round(enriched.reduce((s, e) => s + e._score, 0) / enriched.length) : 0;
  const bestTopic = base.topHashtags[0]?.tag ? `#${base.topHashtags[0].tag}` : enriched[0]?._topic || '—';
  const typeScores = new Map<string, number>();
  for (const e of enriched) typeScores.set(e._type, (typeScores.get(e._type) || 0) + e._score);
  const bestMediaEntry = [...typeScores.entries()].sort((a, b) => b[1] - a[1])[0];
  const bestMedia = bestMediaEntry
    ? bestMediaEntry[0].replace('Text', 'TEXT_POST').replace('Image', 'IMAGE_POST').replace('Video', 'VIDEO_POST')
    : 'TEXT_POST';

  const t0 = sortedByDate[0]?._date?.getTime?.() ?? Date.now();
  const t1 = sortedByDate[sortedByDate.length - 1]?._date?.getTime?.() ?? t0;
  const spanDays = Math.max(1, Math.ceil(Math.abs(t1 - t0) / 86400000));
  const postsPerDay = Math.round((enriched.length / spanDays) * 10) / 10;

  const lengths = enriched.map((e) => e._text.length).sort((a, b) => a - b);
  const optimalLen = lengths.length
    ? lengths[Math.floor(lengths.length * 0.75)] > 400
      ? '500+ chars'
      : '200–400 chars'
    : '—';

  const recommendations = [
    `Best time to post: ${bestTimeLabel} (avg engagement heuristic: ${Math.round(bestCell.v || avgScore)}).`,
    `Worst time to avoid: ${worstTimeLabel} (avg engagement heuristic: ${Math.round(worstCell.v || 0)}).`,
    `Optimal text length: ${optimalLen}.`,
    `Best topic: ${bestTopic} (avg heuristic: ${avgScore}).`,
    `Top media type: ${bestMedia}.`,
    `Posting frequency: ~${postsPerDay} posts/day (ước lượng).`
  ];

  const maxScore = Math.max(...enriched.map((e) => e._score), 1);
  const topPosts = [...enriched]
    .sort((a, b) => b._score - a._score)
    .slice(0, 15)
    .map((e) => ({
      postId: e.postId,
      snippet: e._text.slice(0, 120) + (e._text.length > 120 ? '…' : ''),
      type: e._type,
      topic: e._topic,
      score: Math.round(e._score * 10) / 10,
      rate: Math.round((e._score / maxScore) * 10000) / 100,
      views: Math.round(e._metrics.views || e._text.length * 15),
      likes: Math.round(e._metrics.likes),
      replies: Math.round(e._metrics.replies),
      clicks: 0,
      url: e.url
    }));

  const trendingKeywords = topWords.slice(0, 24).map(([name, count]) => ({ name, count }));

  return {
    base,
    interactionsTrend:
      interactionsTrend.length > 0
        ? interactionsTrend
        : [{ label: '—', likes: 0, replies: 0, reposts: 0 }],
    keywordAnalysis: {
      trendingKeywords,
      topByFrequency: top10Freq,
      topByPerformance: top10PerfFinal
    },
    recommendations,
    heatmap: {
      utcOffsetLabel: 'UTC+7',
      max: maxH,
      cells: heatmapCells
    },
    engagement: {
      formula: 'likes + replies×3 + reposts×2 + quotes×2 + views×0.1',
      note: 'Heuristic từ số cuối text / độ dài — không lấy từ API chính thức.',
      summary: {
        totalPosts: enriched.length,
        averageScore: avgScore,
        bestType: bestMediaEntry?.[0] || 'Text',
        topTopic: bestTopic
      },
      topPosts
    }
  };
}
