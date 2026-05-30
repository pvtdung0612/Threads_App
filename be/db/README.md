# PostgreSQL (skill-db + skill-log-curl)

## DB project

Database: **`crawler_thread_4_html_cursor`**.

Script `npm run db:test` thử kết nối `localhost:5432` (user/pass mặc định `postgres`/`postgres` hoặc `DATABASE_URL`) và **tạo DB** nếu chưa có.

## Bảng log API (skill-log-curl)

Trong **cùng** database `crawler_thread_4_html_cursor`, bảng: **`log_curl_api`**.

```powershell
psql -h localhost -p 5432 -U postgres -d crawler_thread_4_html_cursor -f db/schema.sql
```

`npm run db:test` chỉ **tạo database**; **bảng** cần chạy `schema.sql` một lần (lệnh trên).

Hoặc dùng npm trong thư mục `be/`:

```bash
npm run db:migrate    # schema.sql + db/migrations/*.sql (tên 001_*.sql, 002_*.sql, …)
npm run db:seed       # một dòng demo (__SEED_FAKE__) trong log_curl_api
npm run db:setup      # migrate rồi seed
```

## Biến môi trường BE

Biến `LOG_CURL_DATABASE_URL` là **tuỳ chọn**: không đặt thì BE vẫn ghi log vào Postgres local `crawler_thread_4_html_cursor` (giống `npm run db:test`). Đặt `DISABLE_LOG_CURL=1` nếu không muốn ghi DB.
