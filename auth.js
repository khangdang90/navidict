/* Đăng nhập Google lần đầu (khóa mềm), cùng cách với COLREG 72:
   đăng nhập 1 lần (cần mạng) → lưu trên máy → các lần sau dùng offline.
   Chỉ gửi đi: thông tin đăng nhập và số lượt mở. Từ tra, văn bản, ảnh KHÔNG gửi.
   LOG_URL: link Web app của apps-script.gs. Rỗng = không ghi danh sách và không đếm lượt. */
const GOOGLE_CLIENT_ID = '496068483901-6vqjrtcr1usct0q08d4fh3fkqdhsgqut.apps.googleusercontent.com';
const LOG_URL = 'https://script.google.com/macros/s/AKfycbxXAcuANL3zudycE6URNWQQNVq_rdxJw5Lomw0itD_NTD6HyPJCP3c0qtlNZJ-vkOg/exec';
const OWNER = '11efa95936cd3f2b2821348c68d6236cf953e54af2790244a3f3e431c7590e8d'; // SHA-256 email chủ app: chỉ email này thấy số người dùng
const store = {
  get(k) { try { return localStorage.getItem('navidict.' + k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('navidict.' + k, v); return true; } catch (e) { return false; } }
};
const GATE = {
  text: 'Đăng nhập bằng tài khoản Google một lần. Sau đó app dùng được offline.' + (LOG_URL ? ' Email và tên của bạn được ghi lại để chủ app biết ai đang dùng. App cũng đếm tổng số lượt mở, không kèm tên.' : '') + ' Nội dung bạn tra, dịch và ảnh không gửi đi đâu.',
  hint: 'Nếu mở từ Zalo hoặc Facebook mà không đăng nhập được, hãy mở link này bằng Chrome hoặc Safari.',
  offline: 'Lần đăng nhập đầu tiên cần có mạng.', fail: 'Đăng nhập không thành công. Thử lại.'
};
function gateMsg(s) { document.getElementById('gateMsg').textContent = s || ''; }
function gateAuth() { try { return JSON.parse(store.get('auth')); } catch (e) { return null; } }
async function sha256(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const post = b => fetch(LOG_URL, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(b) }).then(r => r.text());

// Google gọi hàm này sau khi đăng nhập; credential là ID token (JWT)
function gateCredential(resp) {
  try {
    const p = resp.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p), ch => ch.charCodeAt(0))));
    if (c.aud !== GOOGLE_CLIENT_ID || !/^(https:\/\/)?accounts\.google\.com$/.test(c.iss) || !c.email || c.email_verified === false) throw 0;
    store.set('auth', JSON.stringify({ email: c.email.toLowerCase(), name: c.name || '', t: Date.now() }));
    // gửi kèm token để Apps Script tự kiểm tra với Google; riêng chủ app được trả về khóa để xem số người dùng
    if (LOG_URL) post({ credential: resp.credential, lang: 'vi', ua: navigator.userAgent }).then(s => { if (s.startsWith('key:')) { store.set('key', s.slice(4)); showUserCount(); } }).catch(() => {});
    gateDone();
  } catch (e) { gateMsg(GATE.fail); }
}

// Lượt truy cập: mỗi lần mở app tính 1 (tải lại trang không tính thêm). Mở lúc offline thì cộng dồn trên máy, có mạng gửi sau.
function countOpen() {
  try { if (!LOG_URL || !gateAuth() || location.hostname === 'localhost' || sessionStorage.getItem('navidict.open')) return; sessionStorage.setItem('navidict.open', 1); } catch (e) { return; }
  store.set('opens', +store.get('opens') + 1);
}
// Mỗi lần gửi có mã riêng, giữ nguyên tới khi máy chủ trả "ok": rớt mạng phải gửi lại thì máy chủ nhận ra và không cộng 2 lần
let sending;
async function sendBatches() {
  while (store.get('batch') || +store.get('opens')) {
    if (!store.get('batch')) { store.set('batch', JSON.stringify({ opens: +store.get('opens'), id: Math.random().toString(36).slice(2, 10) })); store.set('opens', 0); }
    if (await post(JSON.parse(store.get('batch'))) !== 'ok') return;
    store.set('batch', '');
  }
}
function sendOpens() {
  if (LOG_URL && !sending && navigator.onLine) sending = sendBatches().catch(() => {}).finally(() => { sending = null; });
  return sending;
}

// Số người đã đăng nhập và số lượt mở ở đầu trang, chỉ hiện cho chủ app; bấm vào mở danh sách.
// Link Sheet do Apps Script trả về cho máy có khóa chủ app, KHÔNG ghi vào mã nguồn (kho công khai).
const sheetLink = s => { try { const u = new URL(s); return u.protocol === 'https:' && u.hostname === 'docs.google.com' && u.pathname.startsWith('/spreadsheets/') ? u.href : ''; } catch (e) { return ''; } };
async function showUserCount() {
  countOpen();
  const sent = sendOpens();
  try {
    const a = gateAuth();
    if (!LOG_URL || !a || await sha256(a.email) !== OWNER) return;
    const el = document.getElementById('userCount'), [n, v] = el.querySelectorAll('b'), key = store.get('key');
    const k = x => x >= 1e4 ? Math.floor(x / 1e3) + 'k' : x;
    const put = (users, opens) => {
      n.textContent = k(users); v.textContent = k(opens); v.parentNode.hidden = !+opens;
      el.title = `${users} người đã đăng nhập, ${opens || 0} lượt mở. Bấm để mở danh sách`;
      el.setAttribute('aria-label', el.title);
      const u = sheetLink(store.get('sheet'));
      el.href = u || '#'; el.onclick = u ? null : e => { e.preventDefault(); alert('Chưa lấy được danh sách. Mở lại app khi có mạng.'); };
      el.hidden = false;
    };
    // Chủ app đăng nhập từ trước khi có danh sách thì chưa có khóa: đăng nhập lại một lần để nhận
    if (!key) {
      n.textContent = 'Đăng nhập lại'; el.title = 'Đăng nhập lại để xem người dùng'; el.hidden = false;
      el.onclick = e => {
        e.preventDefault();
        if (!navigator.onLine) return alert('Cần có mạng để đăng nhập lại.');
        if (confirm('Đăng nhập lại Google một lần để xem số người dùng và danh sách?')) { store.set('auth', ''); location.reload(); }
      };
      return;
    }
    put(store.get('userCount') || '?', store.get('visits'));
    if (!navigator.onLine) return;
    await sent; // gửi lượt này xong mới hỏi số, để số đã gồm lượt này
    const r = JSON.parse(await post({ key }));
    if (Number.isFinite(r.users)) { store.set('visits', r.opens || 0); store.set('userCount', r.users); store.set('sheet', r.sheet || ''); put(r.users, r.opens); }
  } catch (e) {} // mất mạng → giữ nguyên
}

function gateLoad() {
  if (!navigator.onLine) return gateMsg(GATE.offline);
  gateMsg('');
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => {
    google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: gateCredential });
    google.accounts.id.renderButton(document.getElementById('gateBtn'), { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', locale: 'vi' });
  };
  s.onerror = () => gateMsg(GATE.offline);
  document.head.appendChild(s);
}
let onUnlock = () => {};
function gateDone() { document.body.classList.remove('locked'); document.getElementById('gate').hidden = true; onUnlock(); showUserCount(); }
// Chạy fn khi đã đăng nhập; chưa thì hiện màn hình đăng nhập
function gateStart(fn) {
  onUnlock = fn;
  addEventListener('online', () => { if (!gateAuth() && !window.google) gateLoad(); else showUserCount(); });
  if (gateAuth()) return gateDone();
  document.getElementById('gateText').textContent = GATE.text;
  document.getElementById('gateHint').textContent = GATE.hint;
  gateLoad();
}
