// Đọc chữ trong ảnh và PDF, chạy hoàn toàn trong máy.
const Ocr = (() => {
  const url = p => new URL(p, location.href).href;
  let workerP, pdfP, report = () => {};

  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Thiếu dữ liệu đọc ảnh')); document.head.appendChild(s); });
  function worker() {
    if (!workerP) workerP = (async () => {
      if (!window.Tesseract) await script('vendor/tesseract/tesseract.min.js');
      return Tesseract.createWorker('eng', 1, {
        workerPath: url('vendor/tesseract/worker.min.js'), corePath: url('vendor/tesseract/tesseract-core-simd-lstm.wasm.js'),
        langPath: url('vendor/tesseract'), workerBlobURL: false, cacheMethod: 'none',
        logger: m => { if (m.status === 'recognizing text') report(m.progress); }
      });
    })().catch(e => { workerP = null; throw e instanceof Error ? e : new Error(String(e)); });
    return workerP;
  }

  // Chép vùng cần đọc ra canvas mới, chỉnh cỡ cho vừa: chữ nhỏ thì phóng to, ảnh quá lớn thì thu lại để đỡ tốn bộ nhớ
  function cut(src, r) {
    const k = Math.min(Math.max(1, Math.min(3, 1600 / Math.max(r.w, r.h))), 2600 / Math.max(r.w, r.h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(r.w * k)); c.height = Math.max(1, Math.round(r.h * k));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height);
    return c;
  }

  // mode 'paper': chia cho độ sáng nền xung quanh, xóa bóng tay và chỗ sáng tối không đều của ảnh chụp giấy
  // mode 'invert': chữ sáng trên nền tối (biển báo, màn hình)
  function clean(src, mode) {
    const w = src.width, h = src.height, c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(src, 0, 0);
    const im = g.getImageData(0, 0, w, h), d = im.data;
    const lum = (a, i) => a[i] * .299 + a[i + 1] * .587 + a[i + 2] * .114;
    let bg;
    if (mode === 'paper') {
      // Độ sáng nền = điểm sáng nhất trong mỗi ô 32 px và các ô kề bên, nên nét chữ không làm nền bị tối theo
      const s = document.createElement('canvas'), sw = s.width = Math.ceil(w / 32), sh = s.height = Math.ceil(h / 32), top = new Float32Array(sw * sh);
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const k = (y >> 5) * sw + (x >> 5), v = lum(d, (y * w + x) * 4); if (v > top[k]) top[k] = v; }
      const sg = s.getContext('2d'), si = sg.createImageData(sw, sh);
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
        let v = 0;
        for (let j = Math.max(0, y - 1); j <= Math.min(sh - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(sw - 1, x + 1); i++) v = Math.max(v, top[j * sw + i]);
        si.data.set([v, v, v, 255], (y * sw + x) * 4);
      }
      sg.putImageData(si, 0, 0);
      const b = document.createElement('canvas');
      b.width = w; b.height = h;
      const bx = b.getContext('2d', { willReadFrequently: true });
      bx.drawImage(s, 0, 0, w, h);
      bg = bx.getImageData(0, 0, w, h).data;
    }
    for (let i = 0; i < d.length; i += 4) {
      let v = lum(d, i);
      if (bg) v = Math.min(255, v / Math.max(30, lum(bg, i)) * 245);
      if (mode === 'invert') v = 255 - v;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    g.putImageData(im, 0, 0);
    return c;
  }

  // Đọc vùng r của src. Thử cách 1, nếu độ tin cậy thấp thì thử thêm cách cho biển báo, rồi lấy kết quả tốt nhất.
  async function read(src, r, onProgress) {
    const w = await worker(), base = cut(src, r), tries = [['paper', '3'], ['gray', '11'], ['invert', '11']];
    let best = { text: '', confidence: 0 }, top = 0;
    for (let i = 0; i < tries.length; i++) {
      report = p => onProgress(i, p);
      await w.setParameters({ tessedit_pageseg_mode: tries[i][1], preserve_interword_spaces: '0' });
      const { data } = await w.recognize(clean(base, tries[i][0]), { rotateAuto: true });
      // Chấm điểm theo cả độ tin cậy lẫn số chữ: đọc sót nửa trang vẫn có thể báo tin cậy cao. Dưới 40% coi như không đọc được.
      const score = (data.confidence - 40) * data.text.replace(/\s/g, '').length;
      if (/[A-Za-z]{2}/.test(data.text) && score > top) { top = score; best = { text: data.text, confidence: data.confidence }; }
      if (best.confidence >= 75) break;
    }
    return { text: tidy(best.text), confidence: Math.round(best.confidence) };
  }
  const tidy = t => t.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter((l, i, a) => l ? /[A-Za-z0-9]/.test(l) : a[i - 1]).join('\n').trim();

  async function openPdf(file) {
    if (!pdfP) pdfP = import(url('vendor/pdf/pdf.min.mjs')).then(m => { m.GlobalWorkerOptions.workerSrc = url('vendor/pdf/pdf.worker.min.mjs'); return m; }).catch(e => { pdfP = null; throw e; });
    return (await pdfP).getDocument({ data: await file.arrayBuffer(), wasmUrl: url('vendor/pdf/wasm/') }).promise;
  }
  // Vẽ 1 trang PDF ra canvas; trang có sẵn chữ (không phải scan) thì lấy luôn chữ, đúng hơn đọc ảnh
  async function pdfPage(doc, n) {
    const page = await doc.getPage(n), v1 = page.getViewport({ scale: 1 });
    const v = page.getViewport({ scale: Math.min(3, 2200 / Math.max(v1.width, v1.height)) });
    const c = document.createElement('canvas');
    c.width = v.width; c.height = v.height;
    await page.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise;
    const text = tidy((await page.getTextContent()).items.map(i => i.str + (i.hasEOL ? '\n' : '')).join(''));
    return { canvas: c, text: text.length > 20 ? text : '' };
  }
  return { read, openPdf, pdfPage };
})();
