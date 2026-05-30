import type { RequestHandler } from 'express';

/** Chỉ proxy ảnh từ host Meta/Threads — tránh mở endpoint thành proxy tùy ý. */
const ALLOWED_HOST_SUFFIXES = ['cdninstagram.com', 'instagram.com', 'fbcdn.net', 'threads.net'];

function isAllowedImageHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^www\./, '');
  return ALLOWED_HOST_SUFFIXES.some((s) => h === s || h.endsWith(`.${s}`));
}

export const getImageProxy: RequestHandler = async (req, res, next) => {
  try {
    const raw = String(req.query.url || '').trim();
    if (!raw) {
      res.status(400).json({ ok: false, error: 'Thiếu url' });
      return;
    }
    let target: URL | null = null;
    try {
      target = new URL(raw);
    } catch {
      try {
        target = new URL(decodeURIComponent(raw));
      } catch {
        target = null;
      }
    }
    if (!target) {
      res.status(400).json({ ok: false, error: 'URL không hợp lệ' });
      return;
    }
    if (target.protocol !== 'https:') {
      res.status(400).json({ ok: false, error: 'Chỉ cho phép https' });
      return;
    }
    if (!isAllowedImageHost(target.hostname)) {
      res.status(403).json({ ok: false, error: 'Host không được phép' });
      return;
    }

    const upstream = await fetch(target.toString(), {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        Referer: 'https://www.threads.net/',
        'Sec-Fetch-Dest': 'image',
        'Sec-Fetch-Mode': 'no-cors',
        'Sec-Fetch-Site': 'cross-site'
      },
      redirect: 'follow'
    });

    if (!upstream.ok) {
      res.status(502).json({ ok: false, error: `Upstream HTTP ${upstream.status}` });
      return;
    }

    const ct = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!ct.startsWith('image/')) {
      res.status(502).json({ ok: false, error: 'Phản hồi không phải ảnh' });
      return;
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.length > 12 * 1024 * 1024) {
      res.status(502).json({ ok: false, error: 'Ảnh quá lớn' });
      return;
    }

    res.setHeader('Content-Type', ct);
    const cache = upstream.headers.get('cache-control');
    res.setHeader('Cache-Control', cache && cache.length < 200 ? cache : 'public, max-age=86400');
    res.status(200).send(buf);
  } catch (e) {
    next(e);
  }
};
