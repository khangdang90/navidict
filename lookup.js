// Tra từ và tìm thuật ngữ. Không đụng tới giao diện, nên chạy được cả trong trình duyệt lẫn Node (test.js).
// Thứ tự ưu tiên khi trùng từ: từ người dùng thêm → hàng hải → phổ thông.
(function (root) {
  const TOKEN = /[\p{L}\p{N}]+(?:\/[A-Z](?!\p{L}))?(?:['’]\p{L}+)?/gu; // "C/O" là một từ, gạch nối tách từ
  const tokens = s => [...String(s).matchAll(TOKEN)].map(m => ({ t: m[0], i: m.index }));
  const norm = s => tokens(s).map(x => x.t.toLowerCase().replace('’', "'")).join(' ');

  // Các dạng gốc có thể có của một từ: anchors → anchor, batteries → battery, stripped → strip, closing → close
  function variants(w) {
    const out = [w], add = x => { if (x.length > 1 && !out.includes(x)) out.push(x); };
    const cut = n => w.slice(0, -n);
    if (w.endsWith('ies') || w.endsWith('ied')) add(cut(3) + 'y');
    if (/[^s]s$/.test(w)) add(cut(1));
    if (w.endsWith('es')) add(cut(2));
    for (const e of ['ed', 'ing']) if (w.endsWith(e) && w.length > e.length + 2) {
      const s = cut(e.length);
      add(s); add(s + 'e');
      if (/([^aeiou])\1$/.test(s)) add(s.slice(0, -1));
    }
    return out;
  }
  // Với cụm từ chỉ biến đổi từ cuối: "shear forces" → "shear force"
  function phraseVariants(key) {
    const k = key.lastIndexOf(' ') + 1;
    return variants(key.slice(k)).map(v => key.slice(0, k) + v);
  }

  /* data = { user: [...], maritime: [...], general: { từ: { p: phiên âm, m: [[từ loại, [nghĩa]]] } } } */
  function createLookup(data) {
    const user = data.user || [], maritime = data.maritime || [], general = data.general || {};
    const terms = [...user.map(e => ({ ...e, src: 'user' })), ...maritime.map(e => ({ ...e, src: 'maritime' }))];
    const byKey = new Map(), byAbbr = new Map();
    let maxLen = 1;
    for (const e of terms) {
      e.key = norm(e.en);
      if (!e.key) continue;
      if (!byKey.has(e.key)) byKey.set(e.key, []);
      byKey.get(e.key).push(e);
      maxLen = Math.max(maxLen, e.key.split(' ').length);
      if (e.abbr) { if (!byAbbr.has(e.abbr)) byAbbr.set(e.abbr, []); byAbbr.get(e.abbr).push(e); }
    }
    const gen = new Map();
    for (const w of Object.keys(general)) { const k = w.toLowerCase(); if (!gen.has(k)) gen.set(k, []); gen.get(k).push(w); }
    const genKeys = [...gen.keys()].sort();
    const genEntries = k => (gen.get(k) || []).map(w => ({ en: w, src: 'general', ipa: general[w].p || '', meanings: general[w].m }));

    // Khớp đúng từ, kể cả số nhiều, đuôi -ed/-ing và chữ viết tắt
    function exact(q) {
      const raw = String(q).trim(), key = norm(raw), low = raw.toLowerCase(), out = [];
      if (!raw) return out;
      const push = list => { for (const e of list || []) if (!out.some(o => o.src === e.src && o.en === e.en)) out.push(e); };
      const keys = key ? phraseVariants(key) : [];
      for (const src of ['user', 'maritime']) {
        for (const k of keys) { const hit = (byKey.get(k) || []).filter(e => e.src === src); if (hit.length) { push(hit); break; } }
        for (const [a, list] of byAbbr) if (a.toLowerCase() === low) push(list.filter(e => e.src === src));
      }
      // Mục chỉ ghi "Số nhiều của...", "Quá khứ của..." thì kèm luôn từ gốc
      const isForm = e => e.meanings.every(([, g]) => g.every(x => /(số nhiều|phân từ|quá khứ|động từ chia|so sánh)/i.test(x)));
      for (const k of phraseVariants(low)) if (gen.has(k)) { const list = genEntries(k); push(list);
        for (const e of list) for (const [, g] of e.meanings) for (const x of g) { const m = isForm(e) && / của ([a-z' -]+?)\.?$/i.exec(x); if (m) push(genEntries(m[1].toLowerCase())); } // children → child, went → go
        if (!list.every(isForm)) break;
      }
      return out;
    }

    // Gợi ý khi đang gõ: khớp đúng trước, rồi bắt đầu bằng, rồi cụm có chứa từ đó
    function search(q, limit = 30) {
      const low = String(q).trim().toLowerCase(), key = norm(q);
      if (!low) return [];
      const out = exact(q), seen = new Set(out.map(e => e.src + e.en));
      const push = e => { if (out.length < limit && !seen.has(e.src + e.en)) { seen.add(e.src + e.en); out.push(e); } };
      const short = (a, b) => a.key.length - b.key.length;
      if (key) {
        terms.filter(e => e.key.startsWith(key)).sort((a, b) => (a.src === b.src ? short(a, b) : a.src === 'user' ? -1 : 1)).forEach(push);
        terms.filter(e => (' ' + e.key).includes(' ' + key)).sort(short).forEach(push);
      }
      let a = 0, b = genKeys.length;
      while (a < b) { const m = (a + b) >> 1; genKeys[m] < low ? a = m + 1 : b = m; }
      for (; a < genKeys.length && genKeys[a].startsWith(low) && out.length < limit; a++) genEntries(genKeys[a]).forEach(push);
      return out.slice(0, limit);
    }

    // Tìm thuật ngữ trong đoạn văn, ưu tiên cụm dài nhất, không chồng nhau. Trả về [{ start, end, text, entry }]
    function findTerms(text) {
      const tk = tokens(text), out = [];
      for (let i = 0; i < tk.length; i++) {
        let hit = null;
        for (let n = Math.min(maxLen, tk.length - i); n > 0 && !hit; n--) {
          const end = tk[i + n - 1].i + tk[i + n - 1].t.length, part = text.slice(tk[i].i, end);
          for (const k of phraseVariants(norm(part))) {
            const e = (byKey.get(k) || [])[0];
            if (e && gapsOk(text, tk, i, n, e)) { hit = { start: tk[i].i, end, text: part, entry: e, n }; break; }
          }
        }
        if (!hit) { // viết tắt: đúng chữ hoa, từ 2 ký tự, và không trùng nghĩa (SF vừa là lực cắt vừa là hệ số xếp hàng)
          const a = tk[i].t, list = (byAbbr.get(a) || []).filter(e => !e.label);
          const kilo = a === 'KG' && /\d\s*$/.test(text.slice(0, tk[i].i)); // "500 KG" là ki-lô-gam, không phải chiều cao trọng tâm
          if (a.length > 1 && !kilo && new Set(list.map(e => e.vi)).size === 1) hit = { start: tk[i].i, end: tk[i].i + a.length, text: a, entry: list[0], n: 1 };
        }
        if (hit) { i += hit.n - 1; delete hit.n; out.push(hit); }
      }
      return out;
    }
    return { exact, search, findTerms, isAbbr: w => (byAbbr.get(w) || []).some(e => !e.label) };
  }
  // Giữa các từ trong cụm chỉ được có khoảng trắng hoặc gạch nối (dấu phẩy chỉ khi thuật ngữ gốc có phẩy)
  function gapsOk(text, tk, i, n, e) {
    const re = e.en.includes(',') ? /^[\s,-]+$/ : /^[\s-]+$/;
    for (let j = i; j < i + n - 1; j++) if (!re.test(text.slice(tk[j].i + tk[j].t.length, tk[j + 1].i))) return false;
    return true;
  }

  // Nhập file sao lưu "Từ của tôi": bỏ mục hỏng, từ trùng thì lấy bản trong file
  function mergeUser(cur, incoming) {
    if (!Array.isArray(incoming)) throw new Error('File không đúng định dạng');
    const str = v => typeof v === 'string' ? v.trim().slice(0, 500) : '';
    const map = new Map(cur.map(e => [norm(e.en), e]));
    for (const e of incoming) {
      const en = str(e && e.en), vi = str(e && e.vi);
      if (norm(en) && vi) map.set(norm(en), { en, vi, abbr: str(e.abbr), note: str(e.note) });
    }
    return [...map.values()];
  }

  const api = { createLookup, mergeUser, variants, norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Lookup = api;
})(this);
