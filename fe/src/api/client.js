const apiBase = import.meta.env.VITE_API_BASE || '';

async function parseResponse(res) {
  const raw = await res.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error(
      `API không trả JSON (HTTP ${res.status}). Kiểm tra proxy / cổng BE. Đầu body: ${raw.slice(0, 100).replace(/\s+/g, ' ')}`
    );
  }
  if (!res.ok) {
    throw new Error(data.error || `Lỗi API HTTP ${res.status}`);
  }
  return data;
}

export async function apiSearch(q, limit = 24) {
  let res;
  try {
    res = await fetch(`${apiBase}/api/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q, limit })
    });
  } catch (e) {
    if (e instanceof TypeError && String(e.message).includes('fetch')) {
      throw new Error(
        'Không kết nối được BE. Chạy `npm run dev` trong thư mục `be` (mặc định port 4110) và khởi động lại FE.'
      );
    }
    throw e;
  }
  return parseResponse(res);
}

export async function apiProfilePosts(username, limit = 28) {
  let res;
  try {
    res = await fetch(`${apiBase}/api/profile/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, limit })
    });
  } catch (e) {
    if (e instanceof TypeError && String(e.message).includes('fetch')) {
      throw new Error('Không kết nối được BE (xem apiSearch).');
    }
    throw e;
  }
  return parseResponse(res);
}

export function initialsFromHandle(s) {
  const u = String(s || '?').replace(/^@/, '');
  return u.slice(0, 2).toUpperCase();
}
