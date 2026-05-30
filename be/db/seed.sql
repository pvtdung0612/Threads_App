-- Một dòng dữ liệu giả; chạy lại seed vẫn chỉ còn một bản ghi đánh dấu này
DELETE FROM log_curl_api WHERE api_path = '__SEED_FAKE__';
INSERT INTO log_curl_api (api_path, curl_from_fe, curl_outbound, response_payload, duration_ms)
VALUES (
  '__SEED_FAKE__',
  $c$curl -X GET 'http://localhost:4110/api/health'$c$,
  NULL,
  '{"ok": true, "app": "crawler_thread_4_html_cursor", "seed": true}'::jsonb,
  42
);
