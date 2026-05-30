/** In một lần khi boot BE — cấu hình ghi log_curl_api. */
export function printLogCurlStartupHints(): void {
  if (String(process.env.DISABLE_LOG_CURL || '').trim() === '1') {
    console.log('[log_curl_api] DISABLE_LOG_CURL=1 — không ghi DB.');
  } else if (String(process.env.LOG_CURL_DATABASE_URL || process.env.LOG_CURL_DB_URL || '').trim()) {
    console.log('[log_curl_api] Ghi DB theo LOG_CURL_DATABASE_URL / LOG_CURL_DB_URL.');
  } else {
    console.log(
      '[log_curl_api] Chưa đặt LOG_CURL_DATABASE_URL — dùng mặc định postgres@localhost:5432/crawler_thread_4_html_cursor (DISABLE_LOG_CURL=1 để tắt).'
    );
  }
}
