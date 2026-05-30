# Threads_App

Repo: [github.com/pvtdung0612/Threads_App](https://github.com/pvtdung0612/Threads_App). Thư mục local có thể giữ tên cũ (ví dụ `crawler_thread_4_html_cursor`); khi làm việc chỉ cần `cd` vào root có thư mục `be/` và `fe/`.

**Ghi chú path máy dev (Windows):** root thường đặt tại `C:\dung\Programming\Tools\crawler_thread_4_html_cursor` — các lệnh `cd` bên dưới dùng path đầy đủ; nếu bạn clone hoặc đổi chỗ thư mục thì sửa cho khớp.

FE + BE: tìm kiếm theo từ khóa trên **trang search Threads** (HTML), trích xuất bài hiển thị được và hiển thị trên frontend kiểu feed tối (giống Threads).

## Cách chạy

| Vai trò | Đường dẫn (máy dev) |
|--------|----------------------|
| Root repo | `C:\dung\Programming\Tools\crawler_thread_4_html_cursor` |
| Backend | `C:\dung\Programming\Tools\crawler_thread_4_html_cursor\be` |
| Frontend | `C:\dung\Programming\Tools\crawler_thread_4_html_cursor\fe` |

**BE** (PowerShell):

```powershell
cd C:\dung\Programming\Tools\crawler_thread_4_html_cursor\be
npm run dev
```

**FE** (terminal khác):

```powershell
cd C:\dung\Programming\Tools\crawler_thread_4_html_cursor\fe
npm run dev
```

Từ **root** repo (đã `cd` vào folder chứa `be`/`fe`), có thể rút gọn: `cd be` hoặc `cd fe`.
### 1. Backend (Playwright + Express, TypeScript)

```powershell
cd C:\dung\Programming\Tools\crawler_thread_4_html_cursor\be
npm install
npx playwright install chromium
Copy-Item .env.example .env
npm run dev
```

(Bản **Git Bash / Linux / macOS:** thay `Copy-Item .env.example .env` bằng `cp .env.example .env`.)

- **`npm run dev`** — `tsx watch src/index.ts` (hot reload).
- **`npm run build`** rồi **`npm start`** — chạy `dist/index.js` (production).

Cấu trúc `be/src` (service lớn, theo layout Node/TS chuẩn):

- `index.ts` — nạp env, `listen`.
- `server.ts` — `createApp()` (CORS, JSON, log curl middleware, mount `/api`, xử lý `ZodError`).
- `config/env.ts` — Zod + `getEnv()` (dùng chung cổng, timeout scrape, `HEADLESS`, …).
- `routes/api.ts` — gắn router `/api/*`.
- `controllers/` — handler mỏng (health, search, profile).
- `services/threads/` — Playwright scrape (session, search, profile, phân tích dashboard).
- `services/logCurl/` — ghi API curl + outbound Threads (middleware, outbound, startup).
- `repositories/logCurlPool.ts` — pool Postgres + `insertCurlLog`.
- `types/post.ts` — `ThreadPost` / `ThreadPostMap`.

Mặc định API: `http://localhost:4110` (tránh trùng cổng **4100** thường dùng cho project khác).

- `GET /api/health`
- `GET /api/image-proxy?url=<encodeURIComponent(https://…)>` — proxy ảnh từ host Meta/Threads (`cdninstagram.com`, `instagram.com`, `fbcdn.net`, …). FE dùng endpoint này cho **avatar** vì CDN thường chặn hotlink từ `localhost` dù mở URL trực tiếp trên tab vẫn xem được.
- `POST /api/search` — body JSON: `{ "q": "keyword", "limit": 20 }` — mỗi phần tử `items[]` (nguồn `dom`) có: `content` (nội dung đã tách khỏi user/ngày/số cuối), `posted_at`, `like_count` / `comment_count` / `repost_count` / `share_count`, `author_avatar_url` (ảnh đầu trong card), `images` (media bài, không gồm avatar), `card_kind` (`post` \| `repost` \| `quote`) và khi repost/quote: `quoted_*`, vẫn có `text` / `snippet`.
- `GET /api/search?q=keyword&limit=20`
- `POST /api/profile/posts` — `{ "username": "handle", "limit": 25 }` (handle có hoặc không `@`)
- `GET /api/profile/posts?username=handle&limit=25`

Biến môi trường (`.env`):

| Biến | Ý nghĩa |
|------|--------|
| `PORT` | Cổng BE (mặc định **4110**) |
| `SCRAPER_TIMEOUT_MS` | Timeout tải trang |
| `HEADLESS` | `true` / `false` — tắt headless để xem browser khi debug |
| `USE_SYSTEM_CHROME` | `true` — dùng Chrome cài trên máy (Playwright `channel: 'chrome'`) |
| `THREADS_STORAGE_STATE` | Đường dẫn file JSON (Playwright `storage state`) sau khi **đã đăng nhập** Threads — **gần như bắt buộc** để search có dữ liệu |
| `DATABASE_URL` | (Tùy chọn) Chuỗi kết nối Postgres **admin** — dùng cho `npm run db:test` (mặc định `postgres@localhost:5432/postgres`) |
| `LOG_CURL_DATABASE_URL` | (Tuỳ chọn) Chuỗi Postgres cho bảng **`log_curl_api`**. **Nếu không đặt**, BE dùng mặc định dev `postgres@localhost:5432/threads_app`. Đặt **`DISABLE_LOG_CURL=1`** để tắt ghi DB. Cần **`npm run db:migrate`** (đã có bảng) và **restart BE** sau khi đổi env. Đổi tên DB từ bản cũ: tạo DB `threads_app` + migrate, hoặc giữ DB cũ và gán đủ URL trong `LOG_CURL_DATABASE_URL`. |
| `LOG_CURL_PUBLIC_BASE` | (Tùy chọn) Base URL trong cột curl (mặc định `http://localhost:{PORT}`) để import Postman trúng BE. |
| `OUTBOUND_LOG_MAX` | Số request outbound Threads/Meta tối đa ghi DB **mỗi phiên** scrape (mặc định **800**). Đặt **`0`** = không giới hạn. |

#### PostgreSQL + log request (skill-db / skill-log-curl)

1. Tạo DB: `cd C:\dung\Programming\Tools\crawler_thread_4_html_cursor\be` → `npm run db:test`
2. Tạo bảng + dòng demo: `npm run db:setup` (hoặc `npm run db:migrate` rồi `npm run db:seed`)
3. Trong `be/.env` đặt `LOG_CURL_DATABASE_URL` (mẫu trong `.env.example`)

Mỗi lần scrape (search/profile), Playwright gửi nhiều request tới Threads/Meta: các request đó được ghi **thêm** các dòng `api_path` bắt đầu bằng `Outbound→Threads`, cột **`curl_outbound`** là lệnh `curl` tương đương (đã **bỏ** header `Cookie` / `Authorization` — dán Postman thường cần tự thêm cookie phiên). Giới hạn số dòng / phiên: **`OUTBOUND_LOG_MAX`** (mặc định 800, đặt `0` = không giới hạn).

### Đăng nhập Threads cho search (quan trọng)

Threads thường **không** trả kết quả search cho phiên ẩn danh / bot. Cách tạo file auth:

```powershell
cd C:\dung\Programming\Tools\crawler_thread_4_html_cursor\be
npx playwright codegen https://www.threads.net --save-storage=threads-auth.json
```

Cửa sổ mở ra: **đăng nhập Threads**, chờ vào được trang chủ, rồi **đóng cửa sổ** — Playwright ghi `threads-auth.json`.

Trong `be/.env`:

```env
THREADS_STORAGE_STATE=./threads-auth.json
```

Khởi động lại `npm run dev` rồi thử search trên FE.

### 2. Frontend (Vite + React)

Terminal khác:

```powershell
cd C:\dung\Programming\Tools\crawler_thread_4_html_cursor\fe
npm install
npm run dev
```

Mở `http://localhost:5174` — Vite proxy `/api` → BE **`4110`** (đổi bằng `VITE_PROXY_API` trong `fe/.env` nếu cần).

Build tĩnh + chạy cùng origin: có thể serve `fe/dist` qua nginx hoặc `express.static` trên BE; khi đó đặt `VITE_API_BASE` lúc build nếu API khác host (xem `fe/.env.example`).

## Lưu ý quan trọng

- BE mở **threads.net** (và fallback **threads.com**), **cuộn trang**, bắt **GraphQL** + parse **DOM**.
- Threads có thể **yêu cầu đăng nhập** — dùng `THREADS_STORAGE_STATE` (mục trên).
- DOM / API nội bộ có thể **đổi**; khi hỏng cần chỉnh `be/src/services/threads/` (session, scrape search/profile).
- Tuân thủ **Điều khoản** dịch vụ của Meta/Threads khi dùng dữ liệu.

Kết quả **tự kiểm tra bằng curl/fetch** (HTML search không chứa `/post/`, GraphQL không session trả HTML): xem `note/curl-threads-check.md`.

## Cấu trúc

```text
Threads_App/                    # máy dev: C:\dung\Programming\Tools\crawler_thread_4_html_cursor
├── be/
│   ├── src/
│   │   ├── index.ts
│   │   ├── server.ts
│   │   ├── config/env.ts
│   │   ├── routes/api.ts
│   │   ├── controllers/
│   │   ├── repositories/logCurlPool.ts
│   │   ├── services/
│   │   │   ├── logCurl/
│   │   │   └── threads/   # + extractPostsFromDom.pageExpression.txt (chuỗi page.evaluate, tránh __name tsx)
│   │   └── types/post.ts
│   ├── db/
│   ├── scripts/
│   └── package.json
├── fe/src/
│   ├── api/client.js
│   ├── components/
│   ├── pages/
│   ├── styles/global.css
│   ├── App.jsx
│   └── main.jsx
├── templates/images/
├── note/
└── README.md
```