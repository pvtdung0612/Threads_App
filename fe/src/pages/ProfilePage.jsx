import { useCallback, useState } from 'react';
import { apiProfilePosts } from '../api/client.js';
import WarningsBlock from '../components/WarningsBlock.jsx';
import DebugBlock from '../components/DebugBlock.jsx';
import PostCard from '../components/PostCard.jsx';
import Avatar from '../components/Avatar.jsx';
import ProfileAnalyticsLight from '../components/dashboard/ProfileAnalyticsLight.jsx';

export default function ProfilePage() {
  const [handle, setHandle] = useState('');
  const [tab, setTab] = useState('posts');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const run = useCallback(async () => {
    const u = handle.trim().replace(/^@+/, '');
    if (!u) {
      setError('Nhập username (vd: zuck hoặc @zuck).');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await apiProfilePosts(u, 30);
      setResult(data);
    } catch (e) {
      setError(e.message || 'Lỗi');
    } finally {
      setLoading(false);
    }
  }, [handle]);

  const display = result?.username || handle.replace(/^@+/, '') || 'user';
  const analysis = result?.analysis;
  const profileAvatarUrl = result?.items?.find((i) => i.author_avatar_url)?.author_avatar_url || '';

  return (
    <div className="page">
      <div className="page-pad">
        <h1 className="page-title">Phân tích bài đăng theo user</h1>
        <p className="page-desc">
          Nhập <strong>username Threads</strong> (không cần số id nội bộ Meta — chỉ handle hiển thị @…). BE mở
          profile, cuộn feed, lọc bài đúng user và tính thống kê text (hashtag, độ dài, …).
        </p>

        <div className="search-bar">
          <span className="search-icon" aria-hidden>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </span>
          <input
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@username"
            onKeyDown={(e) => e.key === 'Enter' && run()}
            disabled={loading}
            aria-label="Threads username"
          />
          <button type="button" className="btn-primary" onClick={run} disabled={loading}>
            {loading ? '…' : 'Phân tích'}
          </button>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}
      <WarningsBlock warnings={result?.warnings} />
      <DebugBlock data={result?.debug} />

      {result ? (
        <>
          <div className="profile-hero">
            <div className="profile-row">
              <div className="profile-meta">
                <h1>{display}</h1>
                <div className="handle">
                  <a href={`https://www.threads.net/@${display}`} target="_blank" rel="noreferrer">
                    @{display}
                  </a>{' '}
                  · {result.count} bài (trong giới hạn scrape)
                </div>
              </div>
              <Avatar url={profileAvatarUrl} handle={display} size="xl" className="profile-avatar-wrap" />
            </div>
            <div className="profile-tabs">
              <button type="button" className={tab === 'posts' ? 'active' : ''} onClick={() => setTab('posts')}>
                Bài đăng
              </button>
              <button type="button" className={tab === 'stats' ? 'active' : ''} onClick={() => setTab('stats')}>
                Thống kê
              </button>
              <button type="button" className={tab === 'dashboard' ? 'active' : ''} onClick={() => setTab('dashboard')}>
                Dashboard ảnh mẫu
              </button>
            </div>
          </div>

          {tab === 'dashboard' && result.dashboard ? (
            <ProfileAnalyticsLight dashboard={result.dashboard} />
          ) : null}

          {tab === 'stats' && analysis ? (
            <div className="page-pad">
              <div className="stat-grid">
                <div className="stat-card">
                  <div className="label">Bài</div>
                  <div className="value">{analysis.postCount}</div>
                </div>
                <div className="stat-card">
                  <div className="label">Ký tự</div>
                  <div className="value">{analysis.totalCharacters}</div>
                </div>
                <div className="stat-card">
                  <div className="label">TB ký tự / bài</div>
                  <div className="value">{analysis.averageCharsPerPost}</div>
                </div>
                <div className="stat-card">
                  <div className="label">Hashtag (loại)</div>
                  <div className="value">{analysis.uniqueHashtags}</div>
                </div>
                <div className="stat-card">
                  <div className="label">Từ (tổng)</div>
                  <div className="value">{analysis.totalWords}</div>
                </div>
                <div className="stat-card">
                  <div className="label">TB từ / bài</div>
                  <div className="value">{analysis.averageWordsPerPost}</div>
                </div>
                <div className="stat-card">
                  <div className="label">Bài có link</div>
                  <div className="value">{analysis.postsContainingUrls}</div>
                </div>
              </div>
              <p className="page-desc" style={{ marginTop: 0 }}>
                Hashtag xuất hiện nhiều nhất (trong các bài đã lấy):
              </p>
              <div className="tag-row">
                {analysis.topHashtags?.length ? (
                  analysis.topHashtags.map((h) => (
                    <span key={h.tag} className="tag">
                      #{h.tag} · {h.count}
                    </span>
                  ))
                ) : (
                  <span className="empty-hint" style={{ padding: 0 }}>
                    Chưa có hashtag.
                  </span>
                )}
              </div>
            </div>
          ) : null}

          {tab === 'posts' ? (
            <main className="feed">
              {result.items?.length ? (
                result.items.map((item) => <PostCard key={item.postId} item={item} />)
              ) : (
                <div className="empty-hint">Không có bài sau khi lọc theo @{display}.</div>
              )}
            </main>
          ) : null}
        </>
      ) : (
        !loading &&
        !error && (
          <div className="empty-hint">
            Nhập @username và bấm Phân tích — giao diện profile + tab giống Threads (ảnh mẫu bạn có thể đặt trong{' '}
            <code>templates/images</code> để soi layout).
          </div>
        )
      )}

      <p className="footer-note">Threads_App · Playwright</p>
    </div>
  );
}
