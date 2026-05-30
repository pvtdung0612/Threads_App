import { Fragment, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar
} from 'recharts';
import '../../styles/dashboard-light.css';

const COL = {
  likes: '#0f766e',
  replies: '#1e293b',
  reposts: '#ca8a04',
  freq: '#f97316',
  perf: '#0d9488'
};

function heatColor(intensity) {
  if (intensity <= 0) return '#f3f4f6';
  if (intensity < 0.22) return '#dbeafe';
  if (intensity < 0.45) return '#93c5fd';
  if (intensity < 0.65) return '#60a5fa';
  if (intensity < 0.82) return '#fb923c';
  return '#ef4444';
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function ProfileAnalyticsLight({ dashboard }) {
  const [sortKey, setSortKey] = useState('score');
  const [sortDir, setSortDir] = useState('desc');

  const posts = dashboard?.engagement?.topPosts || [];

  const sortedPosts = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1;
    const copy = [...posts];
    copy.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'string' && typeof bv === 'string') return av.localeCompare(bv) * dir;
      return ((Number(av) || 0) - (Number(bv) || 0)) * dir;
    });
    return copy;
  }, [posts, sortKey, sortDir]);

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(key === 'snippet' ? 'asc' : 'desc');
    }
  };

  if (!dashboard) return null;

  const trend = dashboard.interactionsTrend || [];
  const kw = dashboard.keywordAnalysis || {};
  const rec = dashboard.recommendations || [];
  const heat = dashboard.heatmap || { cells: [], utcOffsetLabel: 'UTC+7' };
  const eng = dashboard.engagement || {};
  const rows = heat.cells || [];

  return (
    <div className="dash-light">
      <div className="dash-card">
        <h2>Interactions Trend</h2>
        <p className="dash-sub">Likes / replies / reposts tích lũy theo thứ tự bài (heuristic từ scrape).</p>
        <div className="dash-chart-h">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#9ca3af" />
              <YAxis tick={{ fontSize: 11 }} stroke="#9ca3af" />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="likes" name="likes" stroke={COL.likes} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="replies" name="replies" stroke={COL.replies} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="reposts" name="reposts" stroke={COL.reposts} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="dash-card">
        <h2>Keyword Analysis</h2>
        <p className="dash-sub">Từ khóa từ nội dung bài (đã lọc stopword đơn giản).</p>
        <p className="dash-sub" style={{ marginBottom: 10 }}>
          Trending keywords
        </p>
        <div className="dash-tags">
          {(kw.trendingKeywords || []).slice(0, 28).map((k) => (
            <span key={k.name} className="dash-tag">
              {k.name} ({k.count})
            </span>
          ))}
        </div>
      </div>

      <div className="dash-row-2">
        <div className="dash-card">
          <h2>Top Keywords by Frequency</h2>
          <div className="dash-bar-h">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={kw.topByFrequency || []} margin={{ top: 8, right: 8, left: 0, bottom: 32 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="#9ca3af" interval={0} angle={-22} textAnchor="end" height={54} />
                <YAxis tick={{ fontSize: 10 }} stroke="#9ca3af" />
                <Tooltip />
                <Bar dataKey="count" fill={COL.freq} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="dash-card">
          <h2>Best Performing Keywords</h2>
          <p className="dash-sub">Điểm = tần suất từ + engagement heuristic các bài chứa từ.</p>
          <div className="dash-bar-h">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={kw.topByPerformance || []} margin={{ top: 8, right: 8, left: 0, bottom: 32 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="#9ca3af" interval={0} angle={-22} textAnchor="end" height={54} />
                <YAxis tick={{ fontSize: 10 }} stroke="#9ca3af" />
                <Tooltip />
                <Bar dataKey="score" fill={COL.perf} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="dash-card">
        <div className="dash-bulb" aria-hidden>
          <span style={{ fontSize: '1.1rem' }}>💡</span>
          <span>Recommendations</span>
        </div>
        <ul className="dash-rec-list">
          {rec.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </div>

      <div className="dash-card">
        <h2>Best Time to Post Heatmap ({heat.utcOffsetLabel})</h2>
        <p className="dash-sub">Ô sáng hơn = tổng điểm heuristic cao hơn.</p>
        <div className="dash-heat-wrap">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `44px repeat(24, minmax(12px, 1fr))`,
              gap: 3,
              minWidth: 480
            }}
          >
            <div />
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h} style={{ fontSize: 9, color: '#9ca3af', textAlign: 'center' }}>
                {h % 3 === 0 ? h : ''}
              </div>
            ))}
            {rows.map((row, di) => (
              <Fragment key={di}>
                <div style={{ fontSize: 11, color: '#6b7280', textAlign: 'right', paddingRight: 6 }}>
                  {DAY_LABELS[di]}
                </div>
                {row.map((cell) => (
                  <div
                    key={`${di}-${cell.hour}`}
                    className="dash-cell"
                    style={{ background: heatColor(cell.intensity || 0) }}
                    title={`${DAY_LABELS[di]} ${cell.hour}:00 — ${Math.round(cell.value || 0)}`}
                  />
                ))}
              </Fragment>
            ))}
          </div>
        </div>
        <div className="dash-legend">
          <span>Low</span>
          <div className="dash-legend-dots">
            {[0.1, 0.25, 0.45, 0.65, 0.85, 1].map((v) => (
              <span key={v} className="dash-legend-dot" style={{ background: heatColor(v) }} />
            ))}
          </div>
          <span>High</span>
        </div>
      </div>

      <div className="dash-card">
        <h2>Engagement Analytics</h2>
        <p className="dash-sub">Analyze post performance and engagement patterns.</p>
        <div className="dash-formula">
          <strong>Engagement formula:</strong> {eng.formula}
          <br />
          <span style={{ color: 'var(--dash-muted)', fontSize: '0.75rem' }}>{eng.note}</span>
        </div>
        <p className="dash-summary">
          Total posts analyzed: <strong>{eng.summary?.totalPosts ?? 0} posts</strong>. Average engagement score:{' '}
          <strong>{eng.summary?.averageScore ?? 0}</strong>. Best performing post type:{' '}
          <strong>{eng.summary?.bestType ?? '—'}</strong>. Top-performing topic: <strong>{eng.summary?.topTopic ?? '—'}</strong>.
        </p>

        <h2 style={{ marginTop: 20 }}>Top Performing Posts</h2>
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th onClick={() => toggleSort('snippet')}>Post {sortKey === 'snippet' ? (sortDir === 'asc' ? '↑' : '↓') : ''}</th>
                <th onClick={() => toggleSort('type')}>Type</th>
                <th onClick={() => toggleSort('topic')}>Topic</th>
                <th onClick={() => toggleSort('score')}>Score</th>
                <th onClick={() => toggleSort('rate')}>Rate</th>
                <th onClick={() => toggleSort('views')}>Views</th>
                <th onClick={() => toggleSort('likes')}>Likes</th>
                <th onClick={() => toggleSort('replies')}>Replies</th>
                <th onClick={() => toggleSort('clicks')}>Clicks</th>
              </tr>
            </thead>
            <tbody>
              {sortedPosts.map((row) => (
                <tr key={row.postId}>
                  <td>
                    <a href={row.url} target="_blank" rel="noreferrer" style={{ color: '#2563eb' }}>
                      {row.snippet}
                    </a>
                  </td>
                  <td>
                    <span className="dash-badge">{row.type}</span>
                  </td>
                  <td>
                    <span className="dash-badge">{row.topic}</span>
                  </td>
                  <td>{row.score}</td>
                  <td>{row.rate}%</td>
                  <td>{row.views?.toLocaleString?.() ?? row.views}</td>
                  <td>{row.likes?.toLocaleString?.() ?? row.likes}</td>
                  <td>{row.replies?.toLocaleString?.() ?? row.replies}</td>
                  <td>{row.clicks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
