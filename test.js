// Kiểm tra theo đặc tả, gom lỗi để báo hết trong một lần chạy.
'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const { createLookup, mergeUser, variants, norm } = require('./lookup');

const failures = [];
function check(name, fn) {
  try { fn(); }
  catch (err) { failures.push(`${name}: ${err && err.message ? err.message : err}`); }
}
function entry(en, vi, extra = {}) { return { en, vi, ...extra }; }
function hasEn(list, en) { return list.some(x => x.en.toLowerCase() === en.toLowerCase()); }
function terms(entries, text) { return entries.find(x => x.text === text); }

const maritime = [
  entry('ballast', 'nước dằn'), entry('ballast water', 'nước dằn'),
  entry('ballast water exchange', 'trao đổi nước dằn'),
  entry('snap-back zone', 'vùng bật ngược'), entry('shear force', 'lực cắt'),
  entry('chief mate', 'đại phó', { abbr: 'GM' }),
  entry('general manager', 'quản lý chung', { abbr: 'GM' }),
  entry('chief officer', 'đại phó', { abbr: 'C/O' }),
  entry('single face', 'mặt đơn', { abbr: 'SF' }),
  entry('stowage factor', 'hệ số xếp hàng', { abbr: 'SF' }),
  entry('engine room', 'buồng máy', { abbr: 'ER' }),
  entry('user conflict', 'nghĩa hàng hải'),
  entry('close', 'đóng'), entry('strip', 'dải'), entry('battery', 'pin'),
  entry('constructor', 'người xây dựng'), entry('__proto__', 'nguyên mẫu'),
  entry('café', 'quán cà phê'), entry("captain's log", 'nhật ký thuyền trưởng')
];
const user = [entry('USER CONFLICT', 'nghĩa riêng'), entry('my term', 'từ của tôi')];
const general = {
  harbor: { p: '', m: [['n', ['cảng']]] },
  harboring: { p: '', m: [['v', ['che giấu']]] },
  'regex+word': { p: '', m: [['n', ['mẫu']]] }
};
const lookup = createLookup({ user, maritime, general });

check('exact ưu tiên user, maritime, general', () => {
  assert.strictEqual(lookup.exact('user conflict')[0].src, 'user');
  assert.strictEqual(lookup.exact('ballast')[0].src, 'maritime');
  assert.strictEqual(lookup.exact('harbor')[0].src, 'general');
});
check('dạng số nhiều và đuôi tìm được từ gốc', () => {
  for (const [form, base] of [['batteries', 'battery'], ['anchors', 'anchor'], ['boxes', 'box'], ['stripped', 'strip'], ['closing', 'close']]) {
    const l = createLookup({ maritime: [entry(base, 'x')] });
    assert.ok(hasEn(l.exact(form), base), `${form} không tìm ra ${base}`);
  }
  assert.ok(variants('stripped').includes('strip'));
  assert.ok(variants('closing').includes('close'));
});
check('abbreviation exact không phân biệt hoa thường', () => {
  assert.ok(hasEn(lookup.exact('GM'), 'chief mate'));
  assert.ok(hasEn(lookup.exact('gm'), 'chief mate'));
  assert.ok(hasEn(lookup.exact('C/O'), 'chief officer'));
});
check('search prefix, exact trước, giới hạn và query rỗng', () => {
  const l = createLookup({ maritime: [entry('ballast', 'a'), entry('ballast water', 'b'), entry('ballast water exchange', 'c'), entry('balloon', 'd')] });
  assert.deepStrictEqual(l.search(''), []);
  const got = l.search('ballast', 2);
  assert.strictEqual(got.length, 2);
  assert.strictEqual(got[0].en, 'ballast');
  assert.ok(got.every(x => x.en.startsWith('ballast')));
  assert.strictEqual(l.search('ballast')[0].en, 'ballast');
});
check('findTerms chọn cụm dài, không chồng, slice khớp', () => {
  const found = lookup.findTerms('ballast water exchange');
  assert.strictEqual(found.length, 1);
  assert.strictEqual(found[0].text, 'ballast water exchange');
  assert.strictEqual('ballast water exchange'.slice(found[0].start, found[0].end), found[0].text);
});
check('findTerms nhận dấu nối, khoảng trắng và dạng số nhiều cuối cụm', () => {
  for (const s of ['snap-back zone', 'snap back zone']) {
    const f = terms(lookup.findTerms(s), s);
    assert.ok(f, `không nhận ${s}`);
    assert.strictEqual(s.slice(f.start, f.end), f.text);
  }
  assert.ok(terms(lookup.findTerms('shear forces'), 'shear forces'));
});
check('findTerms không nối qua dấu câu, từ thường không phân biệt hoa', () => {
  const split = lookup.findTerms('ballast. Water exchange');
  assert.deepStrictEqual(split.map(x => x.text), ['ballast']);
  assert.ok(terms(lookup.findTerms('BALLAST WATER EXCHANGE'), 'BALLAST WATER EXCHANGE'));
});
check('findTerms abbreviation phân biệt hoa, bỏ một chữ và abbreviation mơ hồ', () => {
  assert.strictEqual(lookup.findTerms('ER').length, 1);
  assert.strictEqual(lookup.findTerms('er').length, 0);
  assert.strictEqual(lookup.findTerms('SF').length, 0);
  const one = createLookup({ maritime: [entry('single', 'đơn', { abbr: 'X' })] });
  assert.strictEqual(one.findTerms('X').length, 0);
});
check('findTerms xử lý apostrophe cong và user override', () => {
  const f = lookup.findTerms('captain’s log');
  assert.strictEqual(f.length, 1);
  assert.strictEqual(f[0].text, 'captain’s log');
  const over = lookup.findTerms('user conflict');
  assert.strictEqual(over[0].entry.src, 'user');
  assert.strictEqual(over[0].entry.vi, 'nghĩa riêng');
});
check('mergeUser hợp nhất không phân biệt hoa, lọc hỏng, validate và round trip', () => {
  const merged = mergeUser([entry('Term', 'cũ')], [entry('term', 'mới'), {}, entry('ok', '   '), entry('', 'x')]);
  assert.strictEqual(merged.length, 1);
  assert.strictEqual(merged.find(x => x.en === 'term').vi, 'mới');
  assert.throws(() => mergeUser([], {}));
  const restored = JSON.parse(JSON.stringify(merged));
  assert.deepStrictEqual(restored, merged);
});
check('dữ liệu hàng hải có trường hợp lệ và không trùng/space thừa', () => {
  const path = fs.existsSync('data/maritime.json') ? 'data/maritime.json' : './maritime.json';
  const data = JSON.parse(fs.readFileSync(path, 'utf8'));
  assert.ok(Array.isArray(data), `${path} phải là mảng`);
  const seen = new Set();
  data.forEach((x, i) => {
    assert.ok(x && typeof x.en === 'string' && x.en.trim(), `item ${i}: en rỗng`);
    assert.ok(typeof x.vi === 'string' && x.vi.trim(), `item ${i}: vi rỗng`);
    assert.ok(typeof x.group === 'string' && x.group.trim(), `item ${i}: group rỗng`);
    assert.strictEqual(typeof x.verified, 'boolean', `item ${i}: verified không boolean`);
    for (const k of ['en', 'vi', 'group']) assert.strictEqual(x[k], x[k].trim(), `item ${i}: ${k} có space đầu/cuối`);
    const key = x.en.toLowerCase();
    assert.ok(!seen.has(key), `item ${i}: en trùng ${x.en}`);
    seen.add(key);
  });
});
check('robustness: rỗng, regex, tiếng Việt, constructor và __proto__', () => {
  assert.deepStrictEqual(lookup.exact(''), []);
  assert.deepStrictEqual(lookup.search('   '), []);
  assert.strictEqual(norm('Café'), 'café');
  assert.ok(hasEn(lookup.exact('regex+word'), 'regex+word'));
  assert.ok(hasEn(lookup.exact('constructor'), 'constructor'));
  assert.ok(hasEn(lookup.exact('__proto__'), '__proto__'));
  assert.doesNotThrow(() => lookup.findTerms('constructor __proto__ Café'));
});

/* ---------- translate.js: phần xử lý chữ, không cần bộ dịch ---------- */
const T = require('./translate');
const real = createLookup({ maritime: JSON.parse(fs.readFileSync(fs.existsSync('data/maritime.json') ? 'data/maritime.json' : './maritime.json', 'utf8')) });
const toOf = s => T.mark(s, real.findTerms).marks.map(m => m.to);
check('shall: bắt buộc, cấm, và "No person shall" không được thành "phải"', () => {
  assert.deepStrictEqual(toOf('It shall be done'), ['phải']);
  assert.deepStrictEqual(toOf('It shall not be done'), ['không được']);
  assert.deepStrictEqual(toOf('No person shall enter'), ['được']);
  assert.deepStrictEqual(toOf('Do it now. None left. It shall be done'), ['phải']);
});
check('mark: thoát ký tự HTML, từ nhiều nghĩa chỉ liệt kê, viết tắt giữ nguyên', () => {
  const r = T.mark('O2 < 21% & the list of GM', real.findTerms);
  assert.ok(r.html.startsWith('O2 &lt; 21% &amp; the list'));
  assert.strictEqual(r.marks.length, 0);
  assert.deepStrictEqual(r.hits.map(h => h.text), ['list', 'GM']);
  assert.deepStrictEqual(toOf('C/O'), ['đại phó']);
});
check('apply: thay chữ trong thẻ, viết hoa đầu câu, thẻ tách đôi chỉ thay 1 lần', () => {
  const marks = [{ to: 'mớn nước mũi', term: {} }, { to: 'phải' }];
  const txt = h => T.apply(h, marks).map(x => x.text).join('');
  assert.strictEqual(txt('<b id="0">Dự thảo</b> <b id="1">sẽ</b> lớn'), 'Mớn nước mũi phải lớn');
  assert.strictEqual(txt('Xong. <b id="0">Dự thảo</b> a <b id="0">b</b> &lt; 2'), 'Xong. Mớn nước mũi a < 2');
});
check('joinLines và unCaps', () => {
  assert.deepStrictEqual(T.joinLines('The ves-\nsel is\nhere.\n\nNext\n1. one\na) two'), ['The vessel is here.', '', 'Next', '1. one', 'a) two']);
  assert.strictEqual(T.unCaps('CHECK SOLAS PLAN', w => w === 'SOLAS'), 'Check SOLAS plan');
  assert.strictEqual(T.unCaps('GM is ok', () => false), 'GM is ok');
});

check('viết tắt: HDG, EBL, VRM tra được; chữ trên núm (SEA, RAIN) không coi là viết tắt trong câu', () => {
  for (const [a, en] of [['HDG', 'heading'], ['EBL', 'electronic bearing line'], ['VRM', 'variable range marker'], ['rain', 'rain clutter control']]) assert.ok(hasEn(real.exact(a), en), a);
  assert.strictEqual(real.isAbbr('RAIN'), false);
  assert.ok(!real.findTerms('HEAVY RAIN AT SEA').some(h => h.entry.label));
});
check('dạng bất quy tắc dẫn về từ gốc', () => {
  const l = createLookup({ general: { children: { m: [['Danh từ', ['Số nhiều của child']]] }, child: { m: [['Danh từ', ['Đứa trẻ.']]] }, went: { m: [['Động từ', ['động từ quá khứ của go.']]] }, go: { m: [['Nội động từ', ['Đi.']]] } } });
  assert.deepStrictEqual(l.exact('children').map(e => e.en), ['children', 'child']);
  assert.deepStrictEqual(l.exact('went').map(e => e.en), ['went', 'go']);
});

check('dịch: tên có dấu phẩy giữ trọn, cụm tự thêm có "shall" không chồng thẻ', () => {
  const T = require('./translate.js'), m = JSON.parse(fs.readFileSync('data/maritime.json', 'utf8'));
  const a = createLookup({ maritime: m }), b = createLookup({ user: [{ en: 'shall not enter', vi: 'cấm vào' }], maritime: m });
  assert.ok(T.mark('Sold on cost, insurance and freight terms.', a.findTerms).marks.some(k => k.to === 'tiền hàng, bảo hiểm và cước'));
  assert.strictEqual(T.mark('No person shall not enter.', b.findTerms).html, 'No person <b id="0">shall not enter</b>.');
  assert.ok(!m.some(e => (e.more || []).includes(e.vi) || /ballast|dưới ki /i.test([e.vi, e.example_vi, ...(e.ph || []).map(p => p[1])].join(' '))));
});
check('ngữ pháp: mục nào cũng có cấu trúc, cách dùng, đủ hai loại ví dụ kèm nghĩa', () => {
  const all = JSON.parse(fs.readFileSync('data/grammar.json', 'utf8')).flatMap(g => g.items);
  assert.strictEqual(new Set(all.map(x => x.id)).size, all.length);
  for (const x of all) { assert.ok(x.en && x.vi && x.form.length && x.use.length && x.day.length > 1 && x.ex.length > 1, x.id); [...x.form, ...x.day, ...x.ex].forEach(p => assert.ok(p.length === 2 && p[0] && p[1], x.id)); }
});
check('files.js: file nào cũng có thật, số byte khớp', () => {
  const { APP_FILES, DATA_FILES, APP_VER } = new Function(fs.readFileSync('files.js', 'utf8') + ';return { APP_FILES, DATA_FILES, APP_VER }')();
  APP_FILES.forEach(f => assert.ok(fs.existsSync(f), f));
  assert.ok(fs.readFileSync('sw.js', 'utf8').includes(`importScripts('files.js?${APP_VER}')`), 'số bản trong sw.js phải trùng APP_VER');
  DATA_FILES.forEach(([f, n]) => assert.strictEqual(fs.statSync(f).size, n, f));
});

if (failures.length) {
  for (const failure of failures) console.error(`FAIL ${failure}`);
  console.error(`${failures.length} case(s) failed`);
  process.exitCode = 1;
} else {
  console.log('OK');
}
