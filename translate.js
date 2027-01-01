// Dịch câu, đoạn văn Anh → Việt bằng bộ dịch Bergamot chạy trong máy, không gửi gì ra mạng.
// Ép đúng thuật ngữ: bọc thuật ngữ bằng thẻ <b id="n">, bộ dịch giữ thẻ đúng vị trí, rồi thay chữ trong thẻ bằng nghĩa chuẩn.
(function (root) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&(#39|apos);/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  // "cảnh giới; người cảnh giới" → lấy nghĩa đầu để đặt vào câu
  // Tên có sẵn dấu phẩy (STCW, CIF) thì phẩy là một phần của tên, không cắt ở đó
  const firstSense = (vi, en) => vi.split(en.includes(',') ? /[;(]/ : /[;,(]/)[0].trim();

  // Nối các dòng bị ngắt giữa câu (chép từ PDF hoặc đọc từ ảnh). Dòng trống và đầu mục thì giữ nguyên.
  function joinLines(text) {
    const out = [];
    for (const l of text.replace(/\r/g, '').split('\n')) {
      const line = l.trim(), prev = out[out.length - 1];
      if (prev && line && /^[a-z(]/.test(line) && !/^\(?[a-z0-9]{1,3}[.)]\s/.test(line) && !/[.!?:;]$/.test(prev))
        out[out.length - 1] = /[a-z]-$/.test(prev) ? prev.slice(0, -1) + line : prev + ' ' + line;
      else out.push(line);
    }
    return out;
  }

  // Biển báo viết hoa toàn bộ: bộ dịch đọc kém, nên đổi về chữ thường, giữ nguyên chữ viết tắt
  function unCaps(line, isAbbr) {
    if (/[a-z]/.test(line) || !/[A-Z]{2}.*[A-Z]/.test(line)) return line;
    const s = line.replace(/[A-Z][A-Z'’]*(?:\/[A-Z](?![A-Z]))?/g, w => isAbbr(w) ? w : w.toLowerCase());
    return s.replace(/[a-z]/, c => c.toUpperCase());
  }

  // Chuẩn bị 1 dòng: trả về HTML đã gắn thẻ, các thuật ngữ tìm thấy, và chữ sẽ thay vào từng thẻ
  function mark(line, findTerms) {
    const hits = findTerms(line), marks = [];
    for (const h of hits) {
      const isAbbr = h.entry.abbr === h.text;
      // Viết tắt như GM, ECDIS để nguyên trong câu; C/O, 2/E thì đổi ra chức danh. Từ nhiều nghĩa (loose) chỉ liệt kê.
      if (!h.entry.loose && (!isAbbr || h.text.includes('/'))) marks.push({ start: h.start, end: h.end, to: firstSense(h.entry.vi, h.entry.en), term: h.entry });
    }
    // Văn bản quy định: "shall" là bắt buộc, không phải "sẽ"
    // "No person shall enter" là "không ai ĐƯỢC vào", dịch "phải" thì ngược nghĩa
    for (const m of line.matchAll(/\bshall(\s+not)?\b/gi)) {
      if (marks.some(k => m.index < k.end && m.index + m[0].length > k.start)) continue; // đã nằm trong thuật ngữ người dùng tự thêm
      const before = line.slice(0, m.index).split(/[.;!?]\s/).pop();
      marks.push({ start: m.index, end: m.index + m[0].length, to: m[1] ? 'không được' : /\b(no|none|nobody|neither|nor|never)\b/i.test(before) ? 'được' : 'phải' });
    }
    marks.sort((a, b) => a.start - b.start);
    let html = '', p = 0;
    marks.forEach((m, i) => { html += esc(line.slice(p, m.start)) + `<b id="${i}">` + esc(line.slice(m.start, m.end)) + '</b>'; p = m.end; });
    return { html: html + esc(line.slice(p)), marks, hits };
  }

  // Đổi kết quả có thẻ thành các đoạn [{ text, term }]. Một thẻ bị tách làm nhiều mảnh thì chỉ thay 1 lần.
  function apply(html, marks) {
    const out = [], used = new Set();
    let sofar = '';
    const push = (text, term) => { if (/\s$/.test(sofar)) text = text.replace(/^\s+/, ''); if (text) { out.push(term ? { text, term } : { text }); sofar += text; } };
    const re = /<b id="(\d+)">([\s\S]*?)<\/b>/g;
    let p = 0, m;
    while ((m = re.exec(html))) {
      push(unesc(html.slice(p, m.index)));
      p = re.lastIndex;
      const k = marks[m[1]], inner = m[2];
      if (!k || !inner.trim() || used.has(m[1])) continue;
      used.add(m[1]);
      const cap = /(^|[.!?]\s)\s*$/.test(sofar); // đầu câu thì viết hoa
      push((/^\s/.test(inner) ? ' ' : '') + (cap ? k.to[0].toUpperCase() + k.to.slice(1) : k.to) + (/\s$/.test(inner) ? ' ' : ''), k.term);
    }
    push(unesc(html.slice(p)));
    return out;
  }

  /* ---------- Gọi bộ dịch trong Web Worker ---------- */
  let ready, worker, seq = 0;
  const wait = new Map();
  const call = (name, ...args) => new Promise((ok, no) => { wait.set(++seq, [ok, no]); worker.postMessage({ id: seq, name, args }); });
  const PAIR = { from: 'en', to: 'vi' };
  function load() {
    if (!ready) ready = (async () => {
      const buf = f => fetch('vendor/model/' + f).then(r => { if (!r.ok) throw new Error('Thiếu dữ liệu dịch'); return r.arrayBuffer(); });
      const [model, shortlist, vocab] = await Promise.all(['model.envi.bin', 'lex.envi.bin', 'vocab.envi.spm'].map(buf));
      worker = new Worker('vendor/bergamot/translator-worker.js');
      worker.onmessage = ({ data: { id, result, error } }) => { const w = wait.get(id); wait.delete(id); error ? w[1](new Error(error.message)) : w[0](result); };
      worker.onerror = e => { for (const w of wait.values()) w[1](new Error(e.message || 'Bộ dịch bị lỗi')); wait.clear(); };
      await call('initialize', {});
      await call('loadTranslationModel', PAIR, { model, shortlist, vocabs: [vocab], qualityModel: null });
    })().catch(e => { ready = null; if (worker) worker.terminate(); worker = null; throw e; });
    return ready;
  }

  // Dịch cả đoạn văn. onLine(i, tổng, đoạn đã dịch) được gọi sau mỗi dòng. stop() trả về true thì dừng.
  async function translate(text, lookup, onLine, stop) {
    await load();
    const lines = joinLines(text), terms = new Map();
    for (let i = 0; i < lines.length; i++) {
      if (stop && stop()) return null;
      let seg = [];
      if (/[A-Za-z]/.test(lines[i])) {
        const { html, marks, hits } = mark(unCaps(lines[i], lookup.isAbbr), lookup.findTerms);
        hits.forEach(h => terms.set(h.entry.src + h.entry.en, h.entry));
        const [r] = await call('translate', { models: [PAIR], texts: [{ text: html, html: true, qualityScores: false }] });
        seg = apply(r.target.text, marks);
      } else if (lines[i]) seg = [{ text: lines[i] }];
      onLine(i, lines.length, seg);
    }
    return [...terms.values()];
  }

  const api = { translate, load, joinLines, unCaps, mark, apply };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Translate = api;
})(this);
