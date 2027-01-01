# NaviDict – việc của chủ app

## Ghi danh sách người dùng vào Google Sheet
1. Mở Sheet "NaviDict – Users" → Tiện ích mở rộng → Apps Script.
2. Xóa mã có sẵn, dán toàn bộ nội dung `apps-script.gs`, bấm Lưu.
3. Triển khai → Tùy chọn triển khai mới → loại **Ứng dụng web**. Thực thi bằng: **Tôi**. Người có quyền truy cập: **Bất kỳ ai**.
4. Cấp quyền khi Google hỏi, rồi chép link kết thúc bằng `/exec`.
5. Dán link vào `LOG_URL` trong `auth.js` (đã dán, từ bản v11). Sửa `apps-script.gs` thì vào Triển khai → Quản lý tùy chọn triển khai → Sửa → Phiên bản mới, để link không đổi.

## Khi sửa app
- Sửa giao diện, mã, thuật ngữ: tăng `APP_VER` trong `files.js` và số ở dòng `importScripts` trong `sw.js`, nếu quên thì máy người dùng không nhận bản mới.
- Sửa file nặng (`vendor/`, `data/general.json`): tăng `DATA_VER` và sửa số byte trong `DATA_FILES`.
- Chạy `node test.js`, phải ra `OK`.
- Số phiên bản ở chân trang tự lấy từ `APP_VER` (navidict-v17 → v1.17), không cần sửa tay.
- Ngữ pháp nằm trong `data/grammar.json`: `day` là ví dụ đời thường, `ex` là ví dụ hàng hải.

## Mở app
- Địa chỉ: https://khangdang90.github.io/navidict/ (shortcut trên Desktop mở địa chỉ này).
- Đẩy lên nhánh `main` là app trên mạng đổi ngay.
- `tools/mo-navidict.ps1` chạy bản trên máy để thử khi sửa app. Muốn đăng nhập ở bản này phải thêm `http://localhost` và `http://localhost:8123` vào Client ID trong Google Cloud.
