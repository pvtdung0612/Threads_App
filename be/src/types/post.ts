/** Bài scrape từ DOM / GraphQL (trường tùy nguồn). */
export interface ThreadPost {
  postId: string;
  author_username?: string;
  url?: string;
  text?: string;
  content?: string;
  snippet?: string;
  posted_at?: string | null;
  like_count?: number | null;
  comment_count?: number | null;
  repost_count?: number | null;
  share_count?: number | null;
  images?: string[];
  source?: string;
}

export type ThreadPostMap = Map<string, ThreadPost>;
