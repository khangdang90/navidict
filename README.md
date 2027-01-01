# NaviDict – Từ điển hàng hải Anh – Việt

App web cài lên điện thoại: tra từ, dịch câu và đoạn văn, dịch từ ảnh và PDF, ngữ pháp có ví dụ. Dữ liệu khoảng 75 MB tải một lần, sau đó dùng không cần mạng. Từ tra, văn bản và ảnh không gửi đi đâu; chỉ thông tin đăng nhập và số lượt mở được gửi.

**Mở app:** https://khangdang90.github.io/navidict/

- [Khi sửa app](#khi-sửa-app)
- [Danh sách người dùng](#danh-sách-người-dùng)
- [Quy tắc giao diện](#quy-tắc-giao-diện)
- [Nguồn và giấy phép](#nguồn-và-giấy-phép)

## Khi sửa app
- Sửa giao diện, mã, thuật ngữ, ngữ pháp (`APP_FILES`): tăng `APP_VER` trong `files.js` và số ở dòng `importScripts` trong `sw.js`. Quên thì máy người dùng không nhận bản mới. Chân trang tự hiện theo số này (`navidict-v18` → v1.18).
- Sửa file nặng (`vendor/`, `data/general.json`, `data/extra.json`, `data/english.json`): tăng `DATA_VER` và sửa số byte trong `DATA_FILES`. Máy người dùng sẽ tải lại khoảng 75 MB.
- Ngữ pháp nằm trong `data/grammar.json`: `day` là ví dụ đời thường, `ex` là ví dụ hàng hải.
- Chạy `node test.js`, phải ra `OK`.
- `tools/mo-navidict.ps1` chạy bản trên máy để thử. Muốn đăng nhập ở bản này phải thêm `http://localhost` và `http://localhost:8123` vào Client ID trong Google Cloud.
- Đẩy lên nhánh `main` là app trên mạng đổi theo, thường sau vài phút.

## Danh sách người dùng
Người đăng nhập được ghi vào Google Sheet riêng của chủ app. Link đã dán vào `LOG_URL` trong `auth.js`.

- **Sửa `apps-script.gs`:** dán mã mới vào Apps Script, rồi Triển khai → Quản lý tùy chọn triển khai → Sửa → Phiên bản mới, để link không đổi.
- **Làm lại từ đầu:**
  1. Mở Sheet "NaviDict – Users" → Tiện ích mở rộng → Apps Script.
  2. Xóa mã có sẵn, dán toàn bộ `apps-script.gs`, bấm Lưu.
  3. Triển khai → Tùy chọn triển khai mới → **Ứng dụng web**. Thực thi bằng: **Tôi**. Người có quyền truy cập: **Bất kỳ ai**.
  4. Cấp quyền khi Google hỏi, chép link kết thúc bằng `/exec` và dán vào `LOG_URL`.

## Quy tắc giao diện
- **Màu:** 4 bộ nền tối, khai báo ở đầu `style.css`: gốc, `coral`, `wine`, `poppy`. Dùng biến (`--bg`, `--card`, `--fg`, `--pri`…), không ghi thẳng mã màu.
- **Chữ:** font hệ thống, cỡ gốc 16px. Không tải font từ mạng.
- **Thanh đầu trang `#top`:** luôn cố định, rộng hết màn, nền đặc, không `backdrop-filter`. Làm khác thì iPhone (iOS 26) phủ mờ mất chữ.
- **Hiệu ứng kính:** chỉ làm mờ nền ở thanh tab và thông báo nổi. Thẻ nghĩa, danh sách và ô nhập giữ nền đặc để dễ đọc. Tắt kính hoặc bật giảm trong suốt thì không được mất phần nào.
- **Dễ dùng:** nút chính cao ít nhất 44px, chữ tương phản ít nhất 4.5:1, icon SVG có nhãn, tôn trọng `prefers-reduced-motion`.
- **Thử ở bề rộng** 320, 390, 768 và 1366px: không tràn ngang, không bị thanh tab che.

## Nguồn và giấy phép

| Phần | Nguồn | Giấy phép |
|---|---|---|
| `vendor/bergamot/` | npm `@browsermt/bergamot-translator` 0.4.9 | MPL-2.0 |
| `vendor/model/` | Mô hình en-vi 2.0 của Mozilla Firefox Translations (firefox.settings.services.mozilla.com, `translations-models`) | MPL-2.0 |
| `vendor/tesseract/` | npm `tesseract.js` 7.0.0, `tesseract.js-core` 7.0.0 | Apache-2.0, xem `vendor/tesseract/LICENSE` |
| `vendor/tesseract/eng.traineddata.gz` | npm `@tesseract.js-data/eng` 1.0.0 (`4.0.0_best_int`) | MIT |
| `vendor/pdf/` | npm `pdfjs-dist` 6.5.438 (bản legacy) | Apache-2.0; JBIG2 và OpenJPEG xem file kèm theo |
| `data/general.json` | Wiktionary tiếng Việt, bản trích của kaikki.org, xử lý bằng `tools/build_dict.py` | CC BY-SA 4.0 |
| `data/extra.json` | Cùng bản trích Wiktionary trên, xử lý bằng `tools/build_extra.py`; bảng bất quy tắc ghi thêm tay | CC BY-SA 4.0 |
| `data/english.json` | Princeton WordNet 3.1 (npm `wordnet-db` 3.1.14), xử lý bằng `tools/build_english.py` | WordNet License, xem `data/WORDNET-LICENSE.txt` |
| `data/maritime.json` | Soạn riêng cho NaviDict; 419/657 mục được đánh dấu đã kiểm (`verified`). Định nghĩa và ví dụ tự viết | – |
| `data/grammar.json` | Soạn riêng cho NaviDict: 52 cấu trúc, ví dụ tự viết | – |
| `lucian.css`, `lucian.js` | Lucian UX/UI Prompt #008, #092, #435, #439 (lucianlabs.dev), đã chỉnh cho NaviDict | MIT, xem `data/LUCIAN-LICENSE.txt` |

Các file trong `vendor/` giữ nguyên nội dung, chỉ đổi tên file mô hình và file giấy phép của Tesseract.
