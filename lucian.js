/* Lucian UX/UI Prompt #435 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#435
   Thông báo nổi: toast('Đã lưu'), hoặc toast('Đã xóa', hàm hoàn tác) để có nút Hoàn tác.
   Khác bản gốc: nhận nội dung và việc hoàn tác từ app; chỉ dừng giờ khi đang dùng bàn phím (:focus-visible), để trên điện thoại thông báo tự tắt. */
const toast = (function () {
  const rg = document.getElementById('toasts'), tpl = document.getElementById('toastT');
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const H = 56, GAP = 8, LIFE = 4500, MAX = 3;
  const toasts = [];
  let open = false, paused = false, leaveT = 0;
  const live = () => toasts.filter(t => !t.gone);

  function layout() {
    const l = live(), n = l.length;
    l.forEach((t, k) => {
      const i = n - 1 - k, s = t.el.style;
      s.setProperty('--y', (open ? -i * (H + GAP) : -i * 11) + 'px');
      s.setProperty('--s', (open ? 1 : 1 - i * 0.055).toFixed(3));
      s.setProperty('--o', i < MAX ? 1 : 0);
      s.zIndex = String(20 - i);
      t.el.classList.toggle('is-back', !open && i > 0);
    });
    rg.style.height = (open && n > 1 ? n * H + (n - 1) * GAP : H + 20) + 'px';
  }
  function timer(t) {
    clearTimeout(t.tm);
    t.t0 = Date.now();
    if (!paused) t.tm = setTimeout(() => dismiss(t), t.left);
  }
  function bar(t, ms) {
    const i = document.createElement('i');
    i.style.animationDuration = ms + 'ms';
    t.el.querySelector('.u435-pb').replaceChildren(i);
    t.left = ms;
    timer(t);
  }
  function make(text, undo) {
    const el = tpl.content.firstElementChild.cloneNode(true), t = { el }, q = s => el.querySelector(s), bs = el.querySelectorAll('.u435-tx b');
    bs[0].textContent = text;
    q('.u435-x').onclick = () => dismiss(t);
    if (!undo) q('.u435-un').remove();
    else q('.u435-un').onclick = () => {
      if (t.undone) return;
      t.undone = true;
      undo();
      el.classList.add('is-undo');
      bs[0].setAttribute('aria-hidden', 'true'); bs[1].removeAttribute('aria-hidden');
      q('.u435-x').focus({ preventScroll: true });
      bar(t, 2000);
    };
    swipe(t);
    toasts.push(t);
    if (!rm) {
      el.classList.add('is-in');
      el.style.setProperty('--y', '84px'); el.style.setProperty('--s', '.9'); el.style.setProperty('--o', '0');
      el.style.transition = 'none';
      rg.append(el);
      void el.offsetWidth;
      el.style.transition = '';
    } else rg.append(el);
    bar(t, undo ? 7000 : LIFE);
    if (live().length > MAX) dismiss(live()[0], 0, true);
    layout();
  }
  function dismiss(t, dir, quiet) {
    if (t.gone) return;
    t.gone = true;
    clearTimeout(t.tm);
    const el = t.el, other = live().pop();
    if (el.contains(document.activeElement)) (other ? other.el.querySelector('.u435-x') : document.querySelector('[aria-current]')).focus({ preventScroll: true });
    el.style.pointerEvents = 'none';
    const done = () => { el.remove(); toasts.splice(toasts.indexOf(t), 1); };
    layout();
    if (!live().length) setOpen(false);
    if (rm) return done();
    const y = el.style.getPropertyValue('--y') || '0px', s = el.style.getPropertyValue('--s') || '1';
    if (dir) {
      const v = Math.max(1.2, Math.abs(t.v || 0)), dist = 380, duration = Math.max(160, Math.min(320, dist / v));
      el.classList.add('is-drag');
      el.animate([{ transform: `translate3d(${t.dx || 0}px,${y},0) scale(${s})`, opacity: 1 }, { transform: `translate3d(${dir * dist}px,${y},0) scale(${s}) rotate(${dir * 6}deg)`, opacity: 0 }], { duration, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = done;
    } else el.animate([{ opacity: quiet ? 0 : 1 }, { transform: `translate3d(0,calc(${y} + 14px),0) scale(${s * 0.94})`, opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).onfinish = done;
  }
  function swipe(t) {
    const el = t.el;
    let on = false, x0 = 0, last = [];
    el.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button') || t.gone) return;
      on = true; x0 = e.clientX; t.dx = 0; t.v = 0; last = [[e.clientX, e.timeStamp]];
      el.classList.add('is-drag');
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
    });
    el.addEventListener('pointermove', e => {
      if (!on) return;
      t.dx = e.clientX - x0;
      last.push([e.clientX, e.timeStamp]);
      if (last.length > 5) last.shift();
      el.style.setProperty('--x', t.dx.toFixed(1) + 'px');
      el.style.opacity = String(Math.max(0.35, 1 - Math.abs(t.dx) / 320));
    });
    const end = () => {
      if (!on) return;
      on = false;
      const a = last[0], b = last[last.length - 1];
      t.v = b[1] > a[1] ? (b[0] - a[0]) / (b[1] - a[1]) : 0;
      el.style.opacity = '';
      if (Math.abs(t.dx) > 80 || Math.abs(t.v) > 0.6) return dismiss(t, (Math.abs(t.v) > 0.6 ? t.v : t.dx) > 0 ? 1 : -1);
      el.classList.remove('is-drag');
      el.style.setProperty('--x', '0px');
      t.dx = 0;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  function setOpen(v) {
    if (open === v) return;
    open = paused = v;
    rg.classList.toggle('is-paused', v);
    live().forEach(t => { if (v) { clearTimeout(t.tm); t.left = Math.max(500, t.left - (Date.now() - t.t0)); } else timer(t); });
    layout();
  }
  const keyIn = () => rg.querySelector(':focus-visible');
  rg.addEventListener('pointerenter', () => { clearTimeout(leaveT); setOpen(true); });
  rg.addEventListener('pointerleave', () => { clearTimeout(leaveT); leaveT = setTimeout(() => { if (!keyIn()) setOpen(false); }, 120); });
  rg.addEventListener('focusin', () => { if (keyIn()) setOpen(true); });
  rg.addEventListener('focusout', e => { if (!rg.contains(e.relatedTarget)) setOpen(false); });
  rg.addEventListener('keydown', e => {
    const t = e.key === 'Escape' && toasts.find(x => x.el.contains(e.target));
    if (t) { e.preventDefault(); dismiss(t); }
  });
  return make;
})();
