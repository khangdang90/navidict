// Danh sách file để chạy offline. Dùng chung cho sw.js và app.js.
// Thêm file mới vào DATA_FILES thì giữ nguyên DATA_VER: máy đã cài chỉ tải phần còn thiếu.
// Sửa file trong APP_FILES → tăng APP_VER ở đây VÀ ở dòng importScripts trong sw.js. Sửa file trong DATA_FILES → tăng DATA_VER (máy người dùng sẽ tải lại khoảng 75 MB).
const APP_VER = 'navidict-v16';
const DATA_VER = 'navidict-data-1';
const APP_FILES = ['./', './index.html', './style.css', './lucian.css', './lucian.js', './files.js', './lookup.js', './translate.js', './ocr.js', './auth.js', './app.js', './data/maritime.json', './data/grammar.json', './data/WORDNET-LICENSE.txt', './data/LUCIAN-LICENSE.txt', './manifest.webmanifest', './icon.svg', './icon-180.png', './icon-192.png', './icon-512.png'];
// [file, số byte] — số byte để vẽ thanh tiến độ
const DATA_FILES = [
  ['./data/general.json', 12608064],
  ['./data/extra.json', 3844155],
  ['./data/english.json', 7297562],
  ['./vendor/bergamot/translator-worker.js', 17191],
  ['./vendor/bergamot/bergamot-translator-worker.js', 80474],
  ['./vendor/bergamot/bergamot-translator-worker.wasm', 5174294],
  ['./vendor/model/vocab.envi.spm', 785200],
  ['./vendor/model/lex.envi.bin', 4597684],
  ['./vendor/model/model.envi.bin', 31561787],
  ['./vendor/tesseract/tesseract.min.js', 62961],
  ['./vendor/tesseract/worker.min.js', 111307],
  ['./vendor/tesseract/tesseract-core-simd-lstm.wasm.js', 3899472],
  ['./vendor/tesseract/eng.traineddata.gz', 2952873],
  ['./vendor/pdf/pdf.min.mjs', 537769],
  ['./vendor/pdf/pdf.worker.min.mjs', 1327591],
  ['./vendor/pdf/wasm/jbig2.wasm', 103671],
  ['./vendor/pdf/wasm/openjpeg.wasm', 220817]
];
