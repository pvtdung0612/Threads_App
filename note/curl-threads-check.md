# Kết quả tự kiểm tra bằng curl / fetch (Threads)

Ngày kiểm tra: máy dev (Windows), không cookie đăng nhập.

## 1. GET trang search

```text
https://www.threads.net/search?q=test
→ redirect 200 tới https://www.threads.com/search?q=test
```

Lấy HTML bằng `fetch` (User-Agent giống trình duyệt):

- Kích thước body ~500KB+ (shell Meta + JSON nội tuyến trong `<script>`).
- **Số lần xuất hiện chuỗi `/post/` trong HTML: 0** — không có link bài trong HTML tĩnh; kết quả search chỉ có sau khi JS chạy và/hoặc gọi API nội bộ.
- Trong payload có gợi ý trạng thái kiểu **`logged_out`** (phiên chưa đăng nhập).

## 2. POST `https://www.threads.net/api/graphql`

Thử với header `x-ig-app-id: 238260118697367`, `Accept: application/json`, body `doc_id` + `variables` (ví dụ từ tài liệu reverse-engineering cũ):

- **HTTP 200** nhưng **`Content-Type: text/html`**.
- Body bắt đầu bằng `<!DOCTYPE html>...` — **không phải JSON**; server trả về trang shell (hoặc chặn), không phải dữ liệu GraphQL cho client lạ.

## Kết luận cho project FE/BE

1. **`curl` (hoặc `fetch`) chỉ HTML** không đủ để có danh sách bài search — vì **không có `/post/`** trong response ban đầu.
2. **Gọi thẳng `/api/graphql` không có session/cookie hợp lệ** thì không nhận được JSON bài đăng.
3. Vì vậy hướng **Playwright** (chạy JS + bắt response GraphQL sau khi load) và/hoặc **`THREADS_STORAGE_STATE`** sau khi login là phù hợp với thực tế trang Threads hiện tại.

Có thể lặp lại kiểm tra nhanh bằng Node:

```bash
node -e "fetch('https://www.threads.com/search?q=test',{headers:{'User-Agent':'Mozilla/5.0'}}).then(r=>r.text()).then(t=>console.log('/post/',(t.match(/\/post\//g)||[]).length))"
```

Kỳ vọng: in ra `0` khi không đăng nhập / không có dữ liệu nhúng sẵn.
