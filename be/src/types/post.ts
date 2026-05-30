/** Bài scrape từ DOM / GraphQL (trường tùy nguồn). */
export interface ThreadPost {
  postId: string;
  author_username?: string;
  /** Ảnh đại diện người đăng (tách khỏi ảnh nội dung bài). */
  author_avatar_url?: string | null;
  url?: string;
  /** innerText thô card (debug / tương thích). */
  text?: string;
  /** Nội dung chính đã tách khỏi user + ngày + số cuối. */
  content?: string;
  snippet?: string;
  posted_at?: string | null;
  like_count?: number | null;
  comment_count?: number | null;
  repost_count?: number | null;
  share_count?: number | null;
  /** Ảnh/ media bài (không gồm avatar). */
  images?: string[];
  /** post | repost | quote — heuristic DOM. */
  card_kind?: 'post' | 'repost' | 'quote';
  quoted_post_id?: string | null;
  quoted_author_username?: string | null;
  quoted_url?: string | null;
  quoted_snippet?: string | null;
  source?: string;
}

export type ThreadPostMap = Map<string, ThreadPost>;
