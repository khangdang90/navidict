// Giao diện và điều khiển. Dữ liệu người dùng (từ của tôi) chỉ lưu trong máy.
const $ = id => document.getElementById(id);
const json = (k, d) => { try { return JSON.parse(store.get(k)) || d; } catch (e) { return d; } };
// Tạo phần tử bằng textContent, không dùng innerHTML: nội dung dịch, chữ đọc từ ảnh không thể chèn mã vào trang
function el(tag, props, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null && k !== '')); return n; }
const link = (w, text) => el('a', { href: '#tra/' + encodeURIComponent(w) }, text);

let mine = json('mine', []);
let maritime = [], grammar = [], general = null, extra = {}, english = { s: [], w: {} }, lookup = Lookup.createLookup({});
const rebuild = () => { lookup = Lookup.createLookup({ user: mine, maritime, general: general || {} }); };
const SRC = { user: 'Từ của tôi', general: 'Phổ thông' };

/* ---------- Chuyển trang theo địa chỉ #..., nút Back của điện thoại dùng được ---------- */
function route() {
  const [p, arg, grp] = location.hash.slice(1).split('/'), page = $('p-' + p) ? p : 'tra';
  document.querySelectorAll('main > section').forEach(s => { s.hidden = s.id !== 'p-' + page; });
  document.querySelectorAll('#tabs a, .ib').forEach(a => { a.getAttribute('href') === '#' + page ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  if (page === 'tra') { let w = ''; try { w = decodeURIComponent(arg || ''); } catch (e) {} if (w) { $('q').value = w; showWord(w); } else { if (grp) $('q').value = ''; let g = ''; try { g = decodeURIComponent(grp || ''); } catch (e) {} showSearch(g); } }
  if (page === 'tu') { if (arg) { let w = ''; try { w = decodeURIComponent(arg); } catch (e) {} fillForm(w); } showMine(); }
  if (page === 'nguphap') { let a = ''; try { a = decodeURIComponent(arg || ''); } catch (e) {} showGrammar(a, grp); }
  if (page === 'caidat') showSettings();
  scrollTo(0, 0);
}

/* ---------- Tra từ ---------- */
const head = t => el('h3', {}, t);
const pairs = l => el('ul', { className: 'ph' }, ...l.map(([en, vi]) => el('li', {}, el('b', { lang: 'en' }, en), vi ? el('span', {}, vi) : '')));
// Danh sách dài: hiện vài mục đầu, phần còn lại bấm mới mở
const cut = (l, n, make) => l.length <= n + 1 ? [make(l)] : [make(l.slice(0, n)), el('details', {}, el('summary', {}, `Xem thêm ${l.length - n}`), make(l.slice(n)))];
const USE = { 'Ngoại động từ': 'cần tân ngữ theo sau', 'Nội động từ': 'không có tân ngữ theo sau' };
const EPOS = { noun: 'danh từ', verb: 'động từ', adjective: 'tính từ', adverb: 'trạng từ' };

// Mục là một dạng của từ khác ("Số nhiều của child"): giải nghĩa ngay tại đây, kèm cách dùng dạng đó
const FORM = [ // [nhận ra, từ loại tiếng Việt, từ loại WordNet, cách dùng]
  [/số nhiều/i, /danh từ/i, 'noun', 'Dùng khi nói từ hai trở lên.'],
  [/ngôi thứ ba số ít/i, /động từ/i, 'verb', 'Dùng với he, she, it hoặc danh từ số ít ở thì hiện tại đơn.'],
  [/phân từ hiện tại/i, /động từ/i, 'verb', 'Dùng sau be để chỉ việc đang diễn ra, hoặc dùng như danh từ.'],
  [/quá khứ.* và |quá khứ và/i, /động từ/i, 'verb', 'Dùng cho việc đã xảy ra; cũng dùng sau have/has/had hoặc sau be trong câu bị động.'],
  [/phân từ quá khứ|quá khứ phân từ|quá khứ hoàn thành/i, /động từ/i, 'verb', 'Dùng sau have/has/had, hoặc sau be trong câu bị động.'],
  [/quá khứ/i, /động từ/i, 'verb', 'Dùng cho việc đã xảy ra trong quá khứ.'],
  [/so sánh hơn/i, /tính từ|phó từ/i, 'ad', 'Dùng khi so sánh hai đối tượng, thường đi với than.'],
  [/so sánh nhất/i, /tính từ|phó từ/i, 'ad', 'Dùng khi so sánh từ ba đối tượng trở lên, thường đi với the.']];
function formsOf(e) {
  const out = [];
  for (const [, g] of e.meanings || []) for (const x of g) {
    const m = /^(.{3,70}?) của ([a-z' -]+?)\.?$/i.exec(x), f = m && FORM.find(r => r[0].test(m[1]));
    const base = f && lookup.exact(m[2]).find(b => b.src === 'general' && b.en.toLowerCase() === m[2].toLowerCase());
    if (!base || base.en === e.en) continue;
    const ms = base.meanings.filter(([p]) => f[1].test(p));
    const old = out.find(o => o.base.en === base.en && o.wn === f[2]);
    if (old) { if (!old.use.includes(f[3])) old.use.push(f[3]); } else out.push({ base: { ...base, meanings: ms.length ? ms : base.meanings }, wn: f[2], use: [f[3]] });
  }
  return out;
}
// Câu ví dụ có chứa đúng dạng đang tra, tìm trong toàn bộ kho ví dụ
function exWith(w) {
  const re = new RegExp('(^|[^a-z])' + w.replace(/[^a-z0-9' -]/gi, '\\$&') + '(?![a-z])', 'i'), out = [];
  for (const k in extra) for (const p of extra[k].ex || []) if (re.test(p[0]) && !out.some(o => o[0] === p[0]) && out.push(p) > 11) return out;
  return out;
}

// Từ phổ thông: Anh-Anh (WordNet), ngữ pháp, cụm từ, ví dụ (Wiktionary)
function more(e, form) {
  const out = [], x = { ...extra[e.en] }, low = e.en.toLowerCase(), w = (english.w[low] || []).filter(([p]) => !form || p.startsWith(form.wn));
  const stem = low.length > 4 ? low.slice(0, -1) : low; // chỉ lấy ví dụ có chứa chính từ đang tra
  if (w.length) out.push(head('Giải nghĩa Anh – Anh'));
  for (const [pos, ids] of w) {
    const item = i => { const [d, ...ex] = english.s[i], ok = ex.filter(t => t.toLowerCase().includes(stem)); return el('li', {}, d, ...ok.slice(0, 1).map(t => el('em', {}, t))); };
    out.push(el('p', { className: 'pos' }, `${pos} (${EPOS[pos]})`), el('div', { lang: 'en' }, ...cut(ids, 3, l => el('ul', {}, ...l.map(item)))));
  }
  if (form) x.ex = null;
  const use = e.meanings.map(m => m[0]).filter(p => USE[p]).map(p => `${p}: ${USE[p]}.`);
  if (x.u) use.push('Danh từ thường không đếm được: không thêm a/an, không có số nhiều.');
  if (x.f || use.length) out.push(head('Ngữ pháp'), ...(x.f ? [el('dl', {}, ...x.f.flatMap(([k, v]) => [el('dt', {}, k), el('dd', { lang: 'en' }, v)]))] : []), ...use.map(t => el('p', {}, t)));
  if (x.ph) out.push(head('Cụm từ, thành ngữ'), ...cut(x.ph, 5, pairs));
  if (x.ex) out.push(head('Ví dụ'), ...cut(x.ex, 4, pairs));
  return out;
}
function card(e) {
  const c = el('article', { className: 'card e' });
  const h = el('h2', {}, e.en, e.abbr ? el('small', {}, e.abbr) : '', e.ipa ? el('small', {}, '/' + e.ipa + '/') : '', el('span', { className: 'tag' }, SRC[e.src] || e.group));
  c.append(h);
  if (e.src === 'general') {
    for (const [pos, g] of e.meanings) c.append(el('p', { className: 'pos' }, pos), el('ol', {}, ...g.map(x => el('li', {}, x))));
    const fs = formsOf(e);
    for (const f of fs) {
      c.append(head(`Nghĩa của ${e.en} (từ gốc: ${f.base.en})`), ...f.use.map(t => el('p', { className: 'sub' }, t)));
      for (const [pos, g] of f.base.meanings) c.append(el('p', { className: 'pos' }, pos), el('ol', {}, ...g.map(x => el('li', {}, x))));
      c.append(...more(f.base, f));
    }
    if (fs.length) { const ex = exWith(e.en); if (ex.length) c.append(head('Ví dụ với ' + e.en), ...cut(ex, 4, pairs)); }
    else c.append(...more(e));
    return c;
  }
  c.append(el('p', { className: 'vi' }, e.vi));
  if (e.more && e.more.length) c.append(head('Nghĩa khác, cách gọi khác'), el('ul', {}, ...e.more.map(x => el('li', {}, x))));
  if (e.note) c.append(el('p', {}, e.note));
  if (e.def) c.append(head('Giải nghĩa Anh – Anh'), el('p', { lang: 'en' }, e.def));
  if (e.pos) c.append(head('Ngữ pháp'), el('p', {}, e.pos));
  if (e.ph && e.ph.length) c.append(head('Cụm từ thường dùng'), pairs(e.ph));
  if (e.example) c.append(head('Ví dụ'), pairs([[e.example, e.example_vi || '']]));
  const row = el('div', { className: 'row' });
  row.append(el('a', { className: 'btn', href: '#tu/' + encodeURIComponent(e.en) }, 'Sửa nghĩa'));
  c.append(row);
  return c;
}
// Thẻ của dạng từ đã có đủ nghĩa từ gốc thì không lặp lại thẻ từ gốc
const cards = es => { const dup = new Set(es.flatMap(e => formsOf(e).map(f => f.base.en))); return es.filter(e => e.src !== 'general' || !dup.has(e.en)).map(card); };
const brief = e => e.src === 'general' ? e.meanings[0][1][0] : e.vi;
const list = (es, short) => el('ul', { className: 'list' }, ...es.map(e => el('li', {}, el('a', { href: '#tra/' + encodeURIComponent(e.en) }, short ? e.abbr : e.en + (e.abbr ? ' (' + e.abbr + ')' : ''), el('span', {}, (short ? e.en + ': ' : '') + brief(e))))));

function showWord(w) {
  const hit = lookup.exact(w), box = $('results');
  if (!hit.length) return showSearch();
  box.replaceChildren(...cards(hit));
  const more = lookup.search(w, 14).filter(e => !hit.some(h => h.en === e.en));
  if (more.length) box.append(el('p', { className: 'lb' }, 'Từ liên quan'), list(more));
}
function showSearch(group) {
  const q = $('q').value.trim(), box = $('results');
  if (!q) { // trang đầu: xem theo nhóm
    const inG = (e, g) => e.group === g || e.also === g, ab = maritime.filter(e => e.abbr).sort((a, b) => a.abbr.localeCompare(b.abbr));
    const chips = (kind, es) => el('div', { className: 'chips' }, ...[...new Set(es.map(e => e.group))].sort((a, b) => a.localeCompare(b, 'vi')).map(g => el('a', { href: '#tra//' + kind + encodeURIComponent(g) }, g)));
    if (group) {
      const g = group.slice(1), short = group[0] === 'v';
      return box.replaceChildren(el('h2', {}, (short ? 'Viết tắt: ' : '') + g), list((short ? ab : maritime).filter(e => inG(e, g)), short), el('a', { className: 'btn', href: '#tra' }, 'Xem các nhóm khác'));
    }
    return box.replaceChildren(el('h2', {}, 'Thuật ngữ theo nhóm'), chips('t', maritime), el('h2', {}, 'Chữ viết tắt theo nhóm'), chips('v', ab));
  }
  const r = lookup.search(q), n = lookup.exact(q).length; // khớp đúng thì hiện đủ mọi nghĩa, cả hàng hải lẫn phổ thông
  if (r.length) return box.replaceChildren(...cards(r.slice(0, n)), ...(r.length > n ? [list(r.slice(n))] : []));
  // Gõ tiếp mà vẫn không thấy thì chỉ đổi chữ, không vẽ lại để hình không giật
  if (!box.querySelector('.u092-none')) {
    box.replaceChildren($('emptyT').content.cloneNode(true));
    const [tr, add] = box.querySelectorAll('.u092-sg'), cur = () => $('q').value.trim();
    tr.onclick = () => { $('src').value = cur(); location.hash = 'dich'; runTranslate(); };
    add.onclick = () => { location.hash = 'tu/' + encodeURIComponent(cur()); };
  }
  box.querySelector('.u092-nt').textContent = `Không tìm thấy "${q}"`;
  box.querySelector('.u092-ns').textContent = general ? 'Kiểm tra lại chính tả, hoặc thử cách dưới đây' : 'Từ điển phổ thông chưa tải xong.';
}
$('q').addEventListener('input', () => { if (location.hash.includes('/')) history.replaceState(null, '', '#tra'); showSearch(); });
$('q').addEventListener('keydown', e => { if (e.key === 'Enter' && $('q').value.trim()) { $('q').blur(); location.hash = 'tra/' + encodeURIComponent($('q').value.trim()); } });

/* ---------- Ngữ pháp và cụm từ ---------- */
// #nguphap: mục lục; #nguphap/<mã>: một cấu trúc; #nguphap/cum: các nhóm cụm từ; #nguphap/cum/<nhóm>: cụm từ của nhóm đó
function showGrammar(id, grp) {
  const box = $('gram'), back = el('a', { className: 'btn', href: '#nguphap' }, 'Xem các mục khác');
  if (id === 'cum') {
    let g = ''; try { g = decodeURIComponent(grp || ''); } catch (e) {}
    const has = maritime.filter(e => e.ph && e.ph.length);
    if (!g) return box.replaceChildren(el('h2', {}, 'Cụm từ hàng hải theo nhóm'), el('div', { className: 'chips' }, ...[...new Set(has.map(e => e.group))].sort((a, b) => a.localeCompare(b, 'vi')).map(x => el('a', { href: '#nguphap/cum/' + encodeURIComponent(x) }, x))), back);
    back.href = '#nguphap/cum';
    return box.replaceChildren(el('h2', {}, 'Cụm từ: ' + g), ...has.filter(e => e.group === g).map(e => el('article', { className: 'card e' }, el('h2', {}, link(e.en, e.en)), pairs(e.ph))), back);
  }
  const t = grammar.flatMap(g => g.items).find(x => x.id === id);
  if (t) return box.replaceChildren(el('article', { className: 'card e' }, el('h2', { lang: 'en' }, t.en), el('p', { className: 'vi' }, t.vi),
    head('Cấu trúc'), el('dl', {}, ...t.form.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
    head('Cách dùng'), el('ul', {}, ...t.use.map(x => el('li', {}, x))),
    ...(t.sign ? [head('Dấu hiệu nhận biết'), el('p', { lang: 'en' }, t.sign)] : []), ...(t.note ? [head('Lưu ý'), el('p', {}, t.note)] : []),
    head('Ví dụ đời thường'), pairs(t.day), head('Ví dụ hàng hải'), pairs(t.ex)), back);
  box.replaceChildren(el('div', { className: 'chips' }, el('a', { href: '#nguphap/cum' }, 'Cụm từ hàng hải')),
    ...grammar.flatMap(g => [el('h2', {}, g.g), el('ul', { className: 'list' }, ...g.items.map(x => el('li', {}, el('a', { href: '#nguphap/' + x.id }, x.vi, el('span', { lang: 'en' }, x.en)))))]));
}

/* ---------- Dịch ---------- */
let job = 0;
async function runTranslate() {
  const text = $('src').value.trim(), id = ++job;
  if (!text) { $('src').focus(); return; }
  $('go').disabled = true; $('go').textContent = 'Đang dịch…';
  $('out').hidden = false; $('terms').replaceChildren();
  $('dst').replaceChildren(el('div', { className: 'u439-sk' }, el('span', { className: 'sub' }, 'Đang mở bộ dịch…'), el('i', { className: 'b' }), el('i', { className: 'c' })));
  try {
    const found = await Translate.translate(text, lookup, (i, n, seg) => {
      if (id !== job) return;
      if (!i) $('dst').replaceChildren();
      if (seg.length) $('dst').append(el('p', {}, ...seg.map(s => s.term ? link(s.term.en, s.text) : s.text)));
      if (n > 1) $('go').textContent = `Đang dịch ${i + 1}/${n}…`;
    }, () => id !== job);
    if (id !== job || !found) return;
    if (found.length) $('terms').replaceChildren(el('h2', {}, 'Thuật ngữ trong đoạn này'), list(found));
  } catch (e) {
    if (id === job) $('dst').replaceChildren(el('p', { className: 'err' }, navigator.onLine ? 'Không dịch được: ' + e.message : 'Chưa có dữ liệu dịch trong máy. Kết nối mạng rồi vào Cài đặt, bấm Tải dữ liệu.'));
  } finally { if (id === job) { $('go').disabled = false; $('go').textContent = 'Dịch'; } }
}
$('go').onclick = runTranslate;
$('clear').onclick = () => { job++; $('src').value = ''; $('out').hidden = true; $('go').disabled = false; $('go').textContent = 'Dịch'; $('src').focus(); };
let copyTimer;
$('copy').onclick = async () => {
  const box = $('copyBox');
  clearTimeout(copyTimer); box.classList.remove('is-copied'); void box.offsetWidth;
  try { await navigator.clipboard.writeText([...$('dst').children].map(p => p.textContent).join('\n')); box.classList.add('is-copied'); $('copyTip').textContent = 'Đã chép'; } catch (e) { $('copyT').textContent = 'Không chép được'; }
  copyTimer = setTimeout(() => { box.classList.remove('is-copied'); $('copyTip').textContent = ''; $('copyT').textContent = 'Chép bản dịch'; }, 1800);
};

/* ---------- Ảnh và PDF ---------- */
let pdf = null, pageNo = 1, sel = null, busy = false;
const cv = $('cv');
const imgMsg = (s, err) => { $('imgMsg').textContent = s; $('imgMsg').className = err ? 'err' : 'sub'; };
function setImage(src, w, h) {
  const k = Math.min(1, 4000 / Math.max(w, h)); // ảnh điện thoại quá lớn: thu lại để khỏi hết bộ nhớ
  cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
  sel = null; $('box').hidden = true; $('edit').hidden = false; $('ocrOut').hidden = true; setCrop(false);
}
async function openFile(f) {
  if (!f || busy) return;
  busy = true; imgMsg('Đang mở…');
  try {
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) { pdf = await Ocr.openPdf(f); pageNo = 1; await showPage(); }
    else { pdf = null; $('pages').hidden = true; const b = await createImageBitmap(f, { imageOrientation: 'from-image' }); setImage(b, b.width, b.height); b.close(); imgMsg('Xoay cho chữ thẳng đứng, khoanh vùng nếu cần, rồi bấm Đọc chữ.'); }
  } catch (e) { $('edit').hidden = true; imgMsg('Không mở được file này. Ảnh nên là JPG hoặc PNG; PDF không đặt mật khẩu.', true); }
  busy = false;
}
async function showPage() {
  const { canvas, text } = await Ocr.pdfPage(pdf, pageNo);
  setImage(canvas, canvas.width, canvas.height);
  $('pages').hidden = false; $('pg').textContent = `Trang ${pageNo}/${pdf.numPages}`;
  $('prev').disabled = pageNo <= 1; $('next').disabled = pageNo >= pdf.numPages;
  if (text) { showOcr(text, 'lấy thẳng từ PDF'); imgMsg('Trang này có sẵn chữ, không cần đọc ảnh.'); } else imgMsg('Trang scan: bấm Đọc chữ.');
}
const turn = async d => { if (busy) return; busy = true; pageNo += d; imgMsg('Đang mở trang…'); try { await showPage(); } catch (e) { imgMsg('Không mở được trang này.', true); } busy = false; };
$('prev').onclick = () => turn(-1); $('next').onclick = () => turn(1);
for (const id of ['cam', 'file']) $(id).onchange = e => { openFile(e.target.files[0]); e.target.value = ''; };
$('rot').onclick = () => {
  if (busy) return;
  const c = document.createElement('canvas'); c.width = cv.height; c.height = cv.width;
  const g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(cv, 0, 0);
  setImage(c, c.width, c.height);
};
function setCrop(on) { $('crop').setAttribute('aria-pressed', on); $('stage').classList.toggle('crop', on); if (!on && !sel) $('box').hidden = true; }
$('crop').onclick = () => { const on = $('crop').getAttribute('aria-pressed') !== 'true'; if (!on) sel = null; setCrop(on); imgMsg(on ? 'Kéo ngón tay trên ảnh để khoanh phần chữ.' : 'Đọc toàn bộ ảnh.'); };
// Ảnh nằm giữa canvas (object-fit: contain), nên phải tính lại vị trí thật
function view() { const r = cv.getBoundingClientRect(), k = Math.min(r.width / cv.width, r.height / cv.height); return { k, x: r.left + (r.width - cv.width * k) / 2, y: r.top + (r.height - cv.height * k) / 2 }; }
function drawBox() {
  if (!sel) return;
  const v = view(), s = $('stage').getBoundingClientRect();
  Object.assign($('box').style, { left: v.x - s.left + sel.x * v.k + 'px', top: v.y - s.top + sel.y * v.k + 'px', width: sel.w * v.k + 'px', height: sel.h * v.k + 'px' });
  $('box').hidden = false;
}
let from = null;
const at = e => { const v = view(); return { x: Math.max(0, Math.min(cv.width, (e.clientX - v.x) / v.k)), y: Math.max(0, Math.min(cv.height, (e.clientY - v.y) / v.k)) }; };
$('stage').onpointerdown = e => { if ($('crop').getAttribute('aria-pressed') !== 'true' || busy) return; from = at(e); $('stage').setPointerCapture(e.pointerId); };
$('stage').onpointermove = e => { if (!from) return; const p = at(e); sel = { x: Math.min(p.x, from.x), y: Math.min(p.y, from.y), w: Math.abs(p.x - from.x), h: Math.abs(p.y - from.y) }; drawBox(); };
$('stage').onpointerup = $('stage').onpointercancel = () => { if (from && sel && (sel.w < 12 || sel.h < 12)) { sel = null; $('box').hidden = true; } from = null; };
addEventListener('resize', drawBox);
function showOcr(text, note) { $('ocrT').value = text; $('conf').textContent = '(' + note + ')'; $('ocrOut').hidden = false; }
$('read').onclick = async () => {
  if (busy) return;
  busy = true; $('read').disabled = true; imgMsg('Đang mở bộ đọc chữ…');
  try {
    const r = await Ocr.read(cv, sel || { x: 0, y: 0, w: cv.width, h: cv.height }, (i, p) => imgMsg(`Đang đọc chữ, lần ${i + 1}: ${Math.round(p * 100)}%`));
    if (r.text) { showOcr(r.text, `độ tin cậy ${r.confidence}%`); imgMsg(r.confidence < 70 ? 'Ảnh khó đọc, kết quả có thể sai nhiều. Thử khoanh sát phần chữ hoặc chụp lại rõ hơn.' : 'Đã đọc xong.'); }
    else { $('ocrOut').hidden = true; imgMsg('Không thấy chữ. Thử xoay ảnh, khoanh sát phần chữ hoặc chụp gần hơn.', true); }
  } catch (e) { imgMsg(navigator.onLine ? 'Không đọc được: ' + e.message : 'Chưa có dữ liệu đọc ảnh trong máy. Kết nối mạng rồi vào Cài đặt, bấm Tải dữ liệu.', true); }
  busy = false; $('read').disabled = false;
};
$('ocrGo').onclick = () => { $('src').value = $('ocrT').value; location.hash = 'dich'; runTranslate(); };

/* ---------- Từ của tôi ---------- */
const saveMine = () => { const ok = store.set('mine', JSON.stringify(mine)); rebuild(); return ok; };
let editing = ''; // từ đang sửa: đổi cả chữ tiếng Anh thì bỏ mục cũ
function fillForm(w) {
  const k = Lookup.norm(w), e = mine.find(x => Lookup.norm(x.en) === k) || maritime.find(x => Lookup.norm(x.en) === k) || { en: w };
  editing = mine.includes(e) ? k : '';
  $('fEn').value = e.en; $('fVi').value = e.vi || ''; $('fAb').value = e.abbr || ''; $('fNo').value = e.note || ''; $('fMsg').textContent = '';
}
$('form').onreset = () => { editing = ''; };
$('form').onsubmit = ev => {
  ev.preventDefault();
  const e = { en: $('fEn').value, vi: $('fVi').value, abbr: $('fAb').value, note: $('fNo').value };
  if (!Lookup.norm(e.en) || !e.vi.trim()) { $('fMsg').textContent = 'Cần có từ tiếng Anh và nghĩa tiếng Việt.'; $('fMsg').className = 'err'; return; }
  if (editing && editing !== Lookup.norm(e.en)) mine = mine.filter(x => Lookup.norm(x.en) !== editing);
  mine = Lookup.mergeUser(mine, [e]);
  const ok = saveMine();
  ev.target.reset(); showMine();
  $('fMsg').textContent = ok ? '' : 'Máy hết chỗ lưu, từ này sẽ mất khi đóng app.'; $('fMsg').className = ok ? '' : 'err';
  if (ok) toast(`Đã lưu "${e.en.trim()}"`);
};
function showMine() {
  $('mine').replaceChildren(...(mine.length ? [...mine].sort((a, b) => a.en.localeCompare(b.en)).map(e => el('article', { className: 'card e' },
    el('h2', {}, e.en, e.abbr ? el('small', {}, e.abbr) : ''), el('p', { className: 'vi' }, e.vi), e.note ? el('p', {}, e.note) : '',
    el('div', { className: 'row' }, el('button', { onclick: () => { fillForm(e.en); scrollTo(0, 0); $('fVi').focus(); } }, 'Sửa'),
      el('button', { onclick: () => { if (confirm(`Xóa "${e.en}" khỏi Từ của tôi?`)) { mine = mine.filter(x => x !== e); saveMine(); showMine(); toast(`Đã xóa "${e.en}"`, () => { mine = Lookup.mergeUser(mine, [e]); saveMine(); showMine(); }); } } }, 'Xóa'))))
    : [el('p', { className: 'sub' }, 'Chưa có từ nào. Từ bạn thêm được ưu tiên khi tra và khi dịch câu.')]));
}

/* ---------- Cài đặt ---------- */
function showSettings() {
  showOffline();
}
// Bộ màu; thanh trạng thái điện thoại theo màu nền
const barColor = () => { document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); };
document.querySelectorAll('#themes input').forEach(e => { e.checked = e.value === (document.documentElement.dataset.theme || ''); e.onchange = () => { document.documentElement.dataset.theme = e.value; store.set('theme', e.value); barColor(); }; });
$('glass').checked = !document.documentElement.classList.contains('noglass');
$('glass').onchange = e => { document.documentElement.classList.toggle('noglass', !e.target.checked); store.set('glass', e.target.checked ? 'on' : 'off'); };
barColor();
$('exp').onclick = () => {
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ app: 'NaviDict', words: mine }, null, 1)], { type: 'application/json' })), download: 'navidict-tu-cua-toi.json' });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('imp').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const d = JSON.parse(await f.text()), n = mine.length;
    mine = Lookup.mergeUser(mine, d.words);
    const ok = saveMine(); showMine();
    $('bkMsg').textContent = ok ? `Đã nhập. Thêm ${mine.length - n} từ mới, hiện có ${mine.length} từ.` : 'Máy hết chỗ lưu, các từ vừa nhập sẽ mất khi đóng app.'; $('bkMsg').className = ok ? '' : 'err';
  } catch (err) { $('bkMsg').textContent = 'File này không phải bản sao lưu của NaviDict.'; $('bkMsg').className = 'err'; }
};

/* ---------- Dữ liệu offline ---------- */
const MB = n => Math.round(n / 1e6) + ' MB';
const TOTAL = DATA_FILES.reduce((s, f) => s + f[1], 0);
let loading = false;
async function missing() {
  const c = await caches.open(DATA_VER), out = [];
  for (const f of DATA_FILES) if (!await c.match(f[0])) out.push(f);
  return out;
}
async function showOffline() {
  if (!('caches' in window)) { $('offT').textContent = 'Trình duyệt này không lưu offline được.'; $('offB').hidden = true; return; }
  const m = await missing().catch(() => DATA_FILES);
  $('offT').textContent = !m.length ? `Đã tải đủ ${MB(TOTAL)}. App dùng được khi không có mạng.` : loading ? 'Đang tải…' : `Còn thiếu ${MB(m.reduce((s, f) => s + f[1], 0))} trong tổng ${MB(TOTAL)}.`;
  $('offB').hidden = !m.length || loading;
}
function bar(text, p, btn, fn) { $('bar').hidden = !text; $('barT').textContent = text || ''; $('barP').hidden = p == null; if (p != null) $('barP').value = p; $('barB').hidden = !btn; $('barB').textContent = btn || ''; $('barB').onclick = fn || null; }
// Mở từ điển phổ thông ngay khi 3 file từ điển đã có trong máy, không chờ bộ dịch và bộ đọc ảnh tải xong
let dictOn = false;
const dictReady = rest => !rest.some(f => f[0].startsWith('./data/'));
async function loadDict() {
  if (dictOn) return;
  dictOn = true;
  const get = f => fetch(f).then(r => r.json());
  try { extra = await get('data/extra.json'); english = await get('data/english.json'); } catch (e) { dictOn = false; }
  try { general = await get('data/general.json'); rebuild(); if (!$('p-tra').hidden && $('q').value) route(); } catch (e) { dictOn = false; }
}
// Tải từng file, file nào xong thì giữ: rớt mạng giữa chừng, lần sau chỉ tải phần còn thiếu
async function download() {
  if (loading || !('caches' in window)) return;
  loading = true;
  try {
    const todo = await missing();
    if (dictReady(todo)) loadDict();
    if (!todo.length) return;
    if (!navigator.onLine) return bar('Chưa tải đủ dữ liệu offline. Cần có mạng để tải tiếp.');
    const c = await caches.open(DATA_VER);
    let done = TOTAL - todo.reduce((s, f) => s + f[1], 0);
    for (const [i, [f, size]] of todo.entries()) {
      const r = await fetch(f, { cache: 'no-cache' });
      if (!r.ok) throw new Error(f);
      const rd = r.body.getReader(), parts = [];
      let got = 0;
      for (;;) {
        const { done: end, value } = await rd.read();
        if (end) break;
        parts.push(value); got += value.length;
        bar(`Đang tải dữ liệu offline: ${MB(done + got)} / ${MB(TOTAL)}`, (done + got) / TOTAL);
      }
      if (got !== size) throw new Error(f + ' tải thiếu');
      await c.put(f, new Response(new Blob(parts), { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } }));
      done += size;
      if (dictReady(todo.slice(i + 1))) loadDict();
    }
    bar('Đã sẵn sàng dùng offline.', null, 'Đóng', () => bar(''));
  } catch (e) {
    console.warn(e);
    bar('Tải dữ liệu offline bị gián đoạn.', null, 'Tải tiếp', download);
  } finally { loading = false; if (!$('p-caidat').hidden) showOffline(); }
}
$('offB').onclick = () => { download(); showOffline(); };

/* ---------- Khởi động ---------- */
$('ver').textContent = 'v1.' + APP_VER.match(/\d+$/)[0]; // số bản tự tăng theo APP_VER
gateStart(async () => {
  addEventListener('hashchange', route);
  route();
  try { [maritime, grammar] = await Promise.all(['data/maritime.json', 'data/grammar.json'].map(f => fetch(f).then(r => r.json()))); rebuild(); route(); } catch (e) { bar('Không mở được dữ liệu thuật ngữ. Tải lại trang.'); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // xin trình duyệt đừng tự xóa dữ liệu
  await download();
  addEventListener('online', download);
  loadDict();
});
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js')
    .then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })) // iPhone giữ app chạy nền lâu: mở lại thì hỏi bản mới
    .catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) bar('Có bản mới.', null, 'Cập nhật', () => location.reload()); });
}
