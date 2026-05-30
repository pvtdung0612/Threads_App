# PostgreSQL (skill-db + skill-log-curl)

## DB project

Database: **`threads_app`** (tên DB local khớp repo GitHub **Threads_App**; Postgres chỉ dùng chữ thường / gạch dưới).

Script `npm run db:test` thử kết nối `localhost:5432` (user/pass mặc định `postgres`/`postgres` hoặc `DATABASE_URL`) và **tạo DB** nếu chưa có.

**Tạo lại DB từ đầu** (xóa mọi dữ liệu trong `threads_app`, áp lại schema + seed):

```bash
npm run db:reset
```

(Cần quyền trên cluster Postgres — kết nối admin qua `DATABASE_URL`, mặc định database `postgres`.)

## Bảng log API (skill-log-curl)

Trong **cùng** database `threads_app`, bảng: **`log_curl_api`**.

```powershell
psql -h localhost -p 5432 -U postgres -d threads_app -f db/schema.sql
```

`npm run db:test` chỉ **tạo database**; **bảng** cần chạy `schema.sql` một lần (lệnh trên).

Hoặc dùng npm trong thư mục `be/`:

```bash
npm run db:migrate    # schema.sql + db/migrations/*.sql (tên 001_*.sql, 002_*.sql, …)
npm run db:seed       # một dòng demo (__SEED_FAKE__) trong log_curl_api
npm run db:setup      # migrate rồi seed
npm run db:reset      # DROP + CREATE threads_app + migrate + seed (mất hết dữ liệu DB project)
```

## Biến môi trường BE

Biến `LOG_CURL_DATABASE_URL` là **tuỳ chọn**: không đặt thì BE vẫn ghi log vào Postgres local `threads_app` (giống `npm run db:test`). Đặt `DISABLE_LOG_CURL=1` nếu không muốn ghi DB.
