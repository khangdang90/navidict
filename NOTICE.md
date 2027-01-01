# Nguồn và giấy phép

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
