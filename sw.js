// Service worker: lưu app vào máy để chạy offline.
// Hai kho riêng: APP_VER (giao diện, nhẹ) và DATA_VER (mô hình dịch, đọc ảnh, từ điển, nặng). Cập nhật giao diện không phải tải lại kho nặng.
importScripts('files.js?navidict-v14'); // số này phải trùng APP_VER: sw.js đổi nội dung thì iPhone mới chắc chắn nhận ra bản mới

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP_VER).then(c => c.addAll(APP_FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => { // chỉ xóa kho cũ của chính app này
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('navidict-') && k !== APP_VER && k !== DATA_VER).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Mở từ bộ nhớ máy trước, kể cả khi Wi-Fi tàu có sóng mà không ra Internet
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // bỏ qua Google (đăng nhập)
  if (/\/sw\.js$/.test(url.pathname)) return;
  e.respondWith((async () => {
    for (const k of [APP_VER, DATA_VER]) { const r = await (await caches.open(k)).match(e.request, { ignoreSearch: true }); if (r) return r; }
    return fetch(e.request);
  })());
});
