import type { Request, RequestHandler, Response } from 'express';
import { insertCurlLog } from '../../repositories/logCurlPool.js';
import { shQ } from './shellQuote.js';

function buildCurlReplayCommand(req: Request): string {
  const port = Number(process.env.PORT || 4110);
  const publicBase = String(
    process.env.LOG_CURL_PUBLIC_BASE || process.env.PUBLIC_API_BASE || `http://localhost:${port}`
  ).replace(/\/$/, '');
  const rawPath = req.originalUrl || req.url || '';
  const fullUrl = `${publicBase}${rawPath.startsWith('/') ? '' : '/'}${rawPath}`;
  const method = (req.method || 'GET').toUpperCase();

  const parts = ['curl'];
  if (method !== 'GET' && method !== 'HEAD') {
    parts.push('-X', method);
  }
  parts.push(shQ(fullUrl));

  const ctype = (req.get('content-type') || '').toLowerCase();
  const wantsJsonBody =
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
    req.body !== undefined &&
    req.body !== null &&
    typeof req.body === 'object' &&
    !Buffer.isBuffer(req.body) &&
    (ctype.includes('application/json') || Object.keys(req.body as object).length > 0);

  if (wantsJsonBody) {
    parts.push('-H', shQ('Content-Type: application/json'));
    parts.push('--data-raw', shQ(JSON.stringify(req.body ?? {})));
  }

  return parts.join(' ');
}

export function logCurlApiMiddleware(): RequestHandler {
  return (req: Request, res: Response, next) => {
    if (!req.path.startsWith('/api/')) return next();

    const started = Date.now();
    const apiPath = `${req.method} ${req.path}`;
    const curlFromFe = buildCurlReplayCommand(req);

    const originalJson = res.json.bind(res) as Response['json'];
    res.json = function logWrapJson(payload: unknown) {
      const durationMs = Date.now() - started;
      void insertCurlLog({
        apiPath,
        curlFromFe,
        curlOutbound: null,
        responsePayload: payload,
        durationMs
      }).catch((err: Error) => console.error('[log_curl_api]', err.message));
      return originalJson(payload);
    };

    next();
  };
}
