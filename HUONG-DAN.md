# NaviDict – việc của chủ app

## Ghi danh sách người dùng vào Google Sheet
1. Mở Sheet "NaviDict – Users" → Tiện ích mở rộng → Apps Script.
2. Xóa mã có sẵn, dán toàn bộ nội dung `apps-script.gs`, bấm Lưu.
3. Triển khai → Tùy chọn triển khai mới → loại **Ứng dụng web**. Thực thi bằng: **Tôi**. Người có quyền truy cập: **Bất kỳ ai**.
4. Cấp quyền khi Google hỏi, rồi chép link kết thúc bằng `/exec`.
5. Dán link vào `LOG_URL` trong `auth.js`. Khi để trống, đăng nhập vẫn chạy nhưng không ghi danh sách.

## Khi sửa app
- Sửa giao diện, mã, thuật ngữ: tăng `APP_VER` trong `files.js`, nếu quên thì máy người dùng không nhận bản mới.
- Sửa file nặng (`vendor/`, `data/general.json`): tăng `DATA_VER` và sửa số byte trong `DATA_FILES`.
- Chạy `node test.js`, phải ra `OK`.
- Số "v1.0" ở chân trang nằm trong `index.html`.

## Mở trên máy tính
Bấm shortcut NaviDict trên Desktop (chạy `tools/mo-navidict.ps1`).
