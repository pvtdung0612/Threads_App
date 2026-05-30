import { initialsFromHandle } from '../api/client.js';

function IconHeart() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 21s-7-4.35-9-9c-1.5-3.3.5-7 4-7 2 0 3.5 1.5 5 3 1.5-1.5 3-3 5-3 3.5 0 5.5 3.7 4 7-2 4.65-9 9-9 9z" />
    </svg>
  );
}
function IconReply() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}
function IconRepost() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3" />
    </svg>
  );
}
function IconShare() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13" />
    </svg>
  );
}

export default function PostCard({ item }) {
  const u = item.author_username || '?';
  return (
    <article className="post-card">
      <div className="post-head">
        <div className="avatar-sm" aria-hidden>
          {initialsFromHandle(u)}
        </div>
        <div>
          <div className="post-user">
            <a href={`https://www.threads.net/@${u}`} target="_blank" rel="noreferrer">
              {u}
            </a>
            <span>@{u}</span>
          </div>
          {item.posted_at ? (
            <div className="post-date" style={{ fontSize: '0.85rem', opacity: 0.75, marginTop: 2 }}>
              {item.posted_at}
            </div>
          ) : null}
        </div>
      </div>
      <div className="post-body">{item.content || item.text || item.snippet || '—'}</div>
      {Array.isArray(item.images) && item.images.length > 0 ? (
        <div
          className="post-images"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
            gap: 8,
            marginTop: 10
          }}
        >
          {item.images.slice(0, 9).map((src, i) => (
            <a key={`${src}-${i}`} href={item.url} target="_blank" rel="noreferrer" className="post-image-link">
              <img
                src={src}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                style={{
                  width: '100%',
                  height: 180,
                  objectFit: 'cover',
                  borderRadius: 10,
                  background: 'var(--surface-2, #222)'
                }}
              />
            </a>
          ))}
        </div>
      ) : null}
      {(item.like_count != null ||
        item.comment_count != null ||
        item.repost_count != null ||
        item.share_count != null) && (
        <div
          className="post-engagement"
          style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '0.85rem', opacity: 0.9, marginTop: 6 }}
        >
          {item.like_count != null && <span>{Number(item.like_count).toLocaleString('vi-VN')} thích</span>}
          {item.comment_count != null && <span>{Number(item.comment_count).toLocaleString('vi-VN')} bình luận</span>}
          {item.repost_count != null && <span>{Number(item.repost_count).toLocaleString('vi-VN')} đăng lại</span>}
          {item.share_count != null && <span>{Number(item.share_count).toLocaleString('vi-VN')} chia sẻ</span>}
        </div>
      )}
      <div className="post-actions">
        <span>
          <IconHeart /> thích
        </span>
        <span>
          <IconReply /> trả lời
        </span>
        <span>
          <IconRepost /> đăng lại
        </span>
        <span>
          <IconShare /> chia sẻ
        </span>
      </div>
      <div className="post-body" style={{ marginTop: 10, fontSize: '0.8rem' }}>
        <a href={item.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
          Mở bài trên Threads →
        </a>
      </div>
    </article>
  );
}
