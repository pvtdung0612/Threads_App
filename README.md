# crawler_thread_4_html_cursor

FE + BE: tìm kiếm theo từ khóa trên **trang search Threads** (HTML), trích xuất bài hiển thị được và hiển thị trên frontend kiểu feed tối (giống Threads).

## Cách chạy

BE:
cd C:\dung\Programming\Tools\crawler_thread_4_html_cursor\be
npm run dev
FE:
cd C:\dung\Programming\Tools\crawler_thread_4_html_cursor\fe
npm run dev

### 1. Backend (Playwright + Express, TypeScript)

```bash
cd be
npm install
npx playwright install chromium
copy .env.example .env
npm run dev
```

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
- `POST /api/search` — body JSON: `{ "q": "keyword", "limit": 20 }` — mỗi phần tử `items[]` (nguồn `dom`) có thêm: `content` (nội dung đã tách), `posted_at` (vd `21/05/2026` hoặc `4 ngày`), `like_count`, `comment_count`, `share_count`, `repost_count` (khi có 4 số cuối), `images` (mảng URL ảnh trong card, tối đa ~18 từ DOM; GraphQL có thể bổ sung), vẫn giữ `text` (full innerText) và `snippet` để tương thích.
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
| `LOG_CURL_DATABASE_URL` | (Tuỳ chọn) Chuỗi Postgres cho bảng **`log_curl_api`**. **Nếu không đặt**, BE dùng mặc định dev `postgres@localhost:5432/crawler_thread_4_html_cursor`. Đặt **`DISABLE_LOG_CURL=1`** để tắt ghi DB. Cần **`npm run db:migrate`** (đã có bảng) và **restart BE** sau khi đổi env. |
| `LOG_CURL_PUBLIC_BASE` | (Tùy chọn) Base URL trong cột curl (mặc định `http://localhost:{PORT}`) để import Postman trúng BE. |
| `OUTBOUND_LOG_MAX` | Số request outbound Threads/Meta tối đa ghi DB **mỗi phiên** scrape (mặc định **800**). Đặt **`0`** = không giới hạn. |

#### PostgreSQL + log request (skill-db / skill-log-curl)

1. Tạo DB: `cd be` → `npm run db:test`
2. Tạo bảng + dòng demo: `npm run db:setup` (hoặc `npm run db:migrate` rồi `npm run db:seed`)
3. Trong `be/.env` đặt `LOG_CURL_DATABASE_URL` (mẫu trong `.env.example`)

Mỗi lần scrape (search/profile), Playwright gửi nhiều request tới Threads/Meta: các request đó được ghi **thêm** các dòng `api_path` bắt đầu bằng `Outbound→Threads`, cột **`curl_outbound`** là lệnh `curl` tương đương (đã **bỏ** header `Cookie` / `Authorization` — dán Postman thường cần tự thêm cookie phiên). Giới hạn số dòng / phiên: **`OUTBOUND_LOG_MAX`** (mặc định 800, đặt `0` = không giới hạn).

### Đăng nhập Threads cho search (quan trọng)

Threads thường **không** trả kết quả search cho phiên ẩn danh / bot. Cách tạo file auth:

```bash
cd be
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

```bash
cd fe
npm install
npm run dev
```

Mở `http://localhost:5174` — Vite proxy `/api` → BE **`4110`** (đổi bằng `VITE_PROXY_API` trong `fe/.env` nếu cần).

Build tĩnh + chạy cùng origin: có thể serve `fe/dist` qua nginx hoặc `express.static` trên BE; khi đó đặt `VITE_API_BASE` lúc build nếu API khác host (xem `fe/.env.example`).

## Lưu ý quan trọng

- BE mở **threads.net** (và fallback **threads.com**), **cuộn trang**, bắt **GraphQL** + parse **DOM**.
- Threads có thể **yêu cầu đăng nhập** — dùng `THREADS_STORAGE_STATE` (mục trên).
- DOM / API nội bộ có thể **đổi**; khi hỏng cần chỉnh `be/src/threadsSession.js` / `scrapeThreadsSearch.js` / `scrapeUserPosts.js`.
- Tuân thủ **Điều khoản** dịch vụ của Meta/Threads khi dùng dữ liệu.

Kết quả **tự kiểm tra bằng curl/fetch** (HTML search không chứa `/post/`, GraphQL không session trả HTML): xem `note/curl-threads-check.md`.

## Cấu trúc

```text
crawler_thread_4_html_cursor/
├── be/src/
│   ├── index.js                 # entry: listen (dotenv)
│   ├── app.js                   # Express app + middleware + mount /api
│   ├── routes/
│   │   └── api.js               # /api/search, /api/profile/posts, /api/health
│   ├── services/
│   │   └── logCurl/             # log curl API + outbound Threads → Postgres
│   │       ├── index.js
│   │       ├── pool.js
│   │       ├── middleware.js
│   │       ├── outboundThreads.js
│   │       ├── shellQuote.js
│   │       └── startup.js
│   ├── threadsSession.js        # Playwright + extract DOM/GraphQL dùng chung
│   ├── scrapeThreadsSearch.js
│   ├── scrapeUserPosts.js
│   ├── analyzeUserPosts.js
│   └── dashboardAnalytics.js
├── fe/src/
│   ├── api/client.js
│   ├── components/
│   ├── pages/
│   ├── styles/global.css
│   ├── App.jsx
│   └── main.jsx
├── templates/images/           # Ảnh mẫu UI (README trong thư mục)
├── note/
└── README.md
```
