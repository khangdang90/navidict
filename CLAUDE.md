# NaviDict
PWA từ điển hàng hải Anh – Việt, HTML/CSS/JS thuần, chạy offline, không dùng AI. Kho công khai: không ghi email hay link Sheet vào đây.

## Khi sửa
- Sửa file trong `APP_FILES`: tăng `APP_VER` ở `files.js` và số ở `importScripts` trong `sw.js`.
- Sửa `vendor/`, `data/general.json`, `extra.json`, `english.json`: tăng `DATA_VER`, sửa số byte trong `DATA_FILES` (người dùng tải lại 75 MB).
- `data/grammar.json`: `day` là ví dụ đời thường, `ex` là ví dụ hàng hải.
- Chạy `node test.js`, phải ra `OK`. Đẩy lên `main` là app trên mạng đổi.
- Sửa `apps-script.gs`: chủ app phải dán lại vào Apps Script và triển khai "Phiên bản mới" trong bản triển khai cũ, để `LOG_URL` không đổi.
- Thêm thư viện hoặc dữ liệu: ghi nguồn vào `NOTICE.md`.

## Giao diện
- Dùng biến màu ở đầu `style.css` (4 bộ màu), font hệ thống.
- `#top` luôn cố định, rộng hết màn, nền đặc, không `backdrop-filter`: iPhone iOS 26 sẽ phủ mờ mất chữ.
- Chỉ làm mờ nền ở thanh tab và thông báo nổi; thẻ, danh sách, ô nhập giữ nền đặc.
- Thử ở 320, 390, 768, 1366px: không tràn ngang.
