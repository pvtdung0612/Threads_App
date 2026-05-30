import { useCallback, useState } from 'react';
import { apiSearch } from '../api/client.js';
import WarningsBlock from '../components/WarningsBlock.jsx';
import DebugBlock from '../components/DebugBlock.jsx';
import PostCard from '../components/PostCard.jsx';

export default function SearchPage() {
  const [q, setQ] = useState('');
  const [seg, setSeg] = useState('top');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const run = useCallback(async () => {
    const query = q.trim();
    if (!query) {
      setError('Nhập từ khóa.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await apiSearch(query, 24);
      setResult(data);
    } catch (e) {
      setError(e.message || 'Lỗi');
    } finally {
      setLoading(false);
    }
  }, [q]);

  return (
    <div className="page">
      <div className="page-pad">
        <h1 className="page-title">Tìm kiếm</h1>
        <p className="page-desc">
          Giao diện theo kiểu Threads (tab + ô tìm). BE vẫn dùng Playwright search — tab &quot;Mới / Tài khoản&quot; chỉ
          là UI (chưa map API riêng từng loại).
        </p>

        <div className="segment">
          {[
            { id: 'top', label: 'Nổi bật' },
            { id: 'recent', label: 'Gần đây' },
            { id: 'accounts', label: 'Tài khoản' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={seg === t.id ? 'active' : ''}
              onClick={() => setSeg(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="search-bar">
          <span className="search-icon" aria-hidden>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
          </span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm kiếm"
            onKeyDown={(e) => e.key === 'Enter' && run()}
            disabled={loading}
            aria-label="Từ khóa tìm kiếm"
          />
          <button type="button" className="btn-primary" onClick={run} disabled={loading}>
            {loading ? '…' : 'Tìm'}
          </button>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}
      <WarningsBlock warnings={result?.warnings} />
      <DebugBlock data={result?.debug} />

      <main className="feed">
        {!loading && !result && !error ? (
          <div className="empty-hint">Nhập từ khóa và bấm Tìm — kết quả hiển thị dạng feed giống Threads.</div>
        ) : null}

        {result?.items?.map((item) => (
          <PostCard key={item.postId} item={item} />
        ))}

        {result && !result.items?.length && !loading ? (
          <div className="empty-hint">Không có bài. Thử THREADS_STORAGE_STATE trên BE hoặc từ khóa khác.</div>
        ) : null}
      </main>

      {result ? (
        <p className="footer-note">
          “{result.query}” · {result.count} bài
        </p>
      ) : null}
    </div>
  );
}
