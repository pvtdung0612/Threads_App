-- Chạy trong database threads_app (repo GitHub: Threads_App, skill-log-curl)
CREATE TABLE IF NOT EXISTS log_curl_api (
  id BIGSERIAL PRIMARY KEY,
  api_path TEXT NOT NULL,
  curl_from_fe TEXT,
  curl_outbound TEXT,
  response_payload JSONB,
  duration_ms INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_log_curl_api_created_at ON log_curl_api (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_log_curl_api_api_path ON log_curl_api (api_path);
