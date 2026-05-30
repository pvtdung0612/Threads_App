import Avatar from './Avatar.jsx';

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

function Metric({ icon, n, label }) {
  const showNum = n != null && !Number.isNaN(Number(n));
  return (
    <span className="post-metric" title={label}>
      {icon}
      {showNum ? <span className="post-metric-num">{Number(n).toLocaleString('vi-VN')}</span> : null}
    </span>
  );
}

export default function PostCard({ item }) {
  const u = item.author_username || '?';
  return (
    <article className="post-card">
      <div className="post-head">
        <Avatar url={item.author_avatar_url} handle={u} size="sm" />
        <div className="post-head-main">
          <div className="post-userline">
            <a className="post-display-name" href={`https://www.threads.net/@${u}`} target="_blank" rel="noreferrer">
              {u}
            </a>
            {item.posted_at ? <span className="post-when"> · {item.posted_at}</span> : null}
          </div>
        </div>
      </div>
      {item.card_kind === 'repost' || item.card_kind === 'quote' ? (
        <div className="post-quoted-hint">
          {item.card_kind === 'repost' ? 'Đăng lại' : 'Trích dẫn'}
          {item.quoted_author_username ? (
            <>
              {' '}
              <a
                href={`https://www.threads.net/@${item.quoted_author_username}`}
                target="_blank"
                rel="noreferrer"
                className="post-quoted-link"
              >
                @{item.quoted_author_username}
              </a>
            </>
          ) : null}
          {item.quoted_url ? (
            <>
              {' · '}
              <a href={item.quoted_url} target="_blank" rel="noreferrer" className="post-quoted-link">
                bài gốc
              </a>
            </>
          ) : null}
          {item.quoted_snippet ? (
            <span className="post-quoted-snippet">
              {item.quoted_snippet.length > 140 ? `${item.quoted_snippet.slice(0, 140)}…` : item.quoted_snippet}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="post-body">{item.content || item.text || item.snippet || '—'}</div>
      {Array.isArray(item.images) && item.images.length > 0 ? (
        <div className="post-images">
          {item.images.slice(0, 9).map((src, i) => (
            <a key={`${src}-${i}`} href={item.url} target="_blank" rel="noreferrer" className="post-image-link">
              <img
                src={src}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                className="post-image-img"
              />
            </a>
          ))}
        </div>
      ) : null}
      {(item.like_count != null ||
        item.comment_count != null ||
        item.repost_count != null ||
        item.share_count != null) && (
        <div className="post-metrics" aria-label="Tương tác">
          <Metric icon={<IconHeart />} n={item.like_count} label="Thích" />
          <Metric icon={<IconReply />} n={item.comment_count} label="Trả lời" />
          <Metric icon={<IconRepost />} n={item.repost_count} label="Đăng lại" />
          <Metric icon={<IconShare />} n={item.share_count} label="Chia sẻ" />
        </div>
      )}
      <div className="post-footer-link">
        <a href={item.url} target="_blank" rel="noreferrer">
          Mở bài trên Threads →
        </a>
      </div>
    </article>
  );
}
