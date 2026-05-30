import type { RequestHandler } from 'express';
import { getLogCurlPool } from '../services/logCurl/index.js';

export const getHealth: RequestHandler = (_req, res) => {
  res.json({
    ok: true,
    app: 'crawler_thread_4_html_cursor',
    be: true,
    log_curl_api_db: Boolean(getLogCurlPool()),
    note:
      'Search/profile via Playwright. API log → DB crawler_thread_4_html_cursor.log_curl_api (mặc định local; DISABLE_LOG_CURL=1 để tắt).'
  });
};
