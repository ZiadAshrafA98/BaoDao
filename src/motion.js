/* Interaction kit, ported from the X n O game (github ZiadAshrafA98/X-n-O) so both products move the same way.
   Windows spring open and close fast; on phones they are bottom sheets you can drag away.
   Numbers roll, words melt in place, switches slide one highlight, nothing jumps. */
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const OUT_IN = 'cubic-bezier(.4,0,1,1)';

/* ---------- numbers roll: old value leaves upward with a blur, the new one comes in from below ---------- */
export function tick(el, val) {
  if (!el) return; val = String(val);
  const cur = [...el.children].find(n => !n.classList.contains('out'));
  if (cur && cur.textContent === val) return;
  if (!cur || still || !el.offsetParent) { el.textContent = ''; const n = document.createElement('span'); n.textContent = val; el.append(n); return }
  cur.classList.add('out'); setTimeout(() => cur.remove(), 320);
  const n = document.createElement('span'); n.className = 'in'; n.textContent = val; el.append(n);
}

/* ---------- words melt into the next through a soft blur, in place ---------- */
export function blurSwap(el, txt) {
  if (!el) return; const cur = el.dataset.t ?? el.textContent; if (cur === txt) return; el.dataset.t = txt;
  if (still || !el.offsetParent) { el.textContent = txt; return }
  el.querySelectorAll('.bs-out').forEach(x => x.remove());
  const old = el.querySelector('.bs-in'), out = document.createElement('span'); out.className = 'bs-out'; out.textContent = cur;
  if (old) { out.style.opacity = getComputedStyle(old).opacity; out.style.filter = getComputedStyle(old).filter }
  const inn = document.createElement('span'); inn.className = 'bs-in'; inn.textContent = txt;
  el.textContent = ''; el.append(out, inn); const E = 'cubic-bezier(.4,0,.2,1)';
  out.animate([{ opacity: out.style.opacity || 1, filter: out.style.filter && out.style.filter !== 'none' ? out.style.filter : 'blur(0)' }, { opacity: 0, filter: 'blur(8px)' }], { duration: 300, easing: E, fill: 'forwards' }).onfinish = () => out.remove();
  inn.animate([{ opacity: 0, filter: 'blur(8px)' }, { opacity: 0, filter: 'blur(8px)', offset: .25 }, { opacity: 1, filter: 'blur(0)' }], { duration: 480, easing: E });
}

/* ---------- segmented switch: one highlight slides between the options ---------- */
export function seg(el, animate) {
  if (!el) return; let th = el.querySelector(':scope>.thumb');
  if (!th) { th = document.createElement('i'); th.className = 'thumb'; th.setAttribute('aria-hidden', 'true'); el.prepend(th) }
  const on = el.querySelector('button[aria-pressed="true"]'); if (!on || !el.offsetParent) return;
  if (!animate) el.classList.add('no-anim');
  th.style.width = on.offsetWidth + 'px'; th.style.transform = 'translateX(' + on.offsetLeft + 'px)';
  if (!animate) { void th.offsetWidth; el.classList.remove('no-anim') }
}

/* ---------- content rises in, one piece after another ---------- */
export function stagger(els) {
  let i = 0; for (const el of els) { if (el.hidden) continue; el.classList.add('stag'); el.style.setProperty('--i', i++); if (still) continue; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '' }
}

/* ---------- windows ---------- */
const opener = new WeakMap();
const isSheet = d => matchMedia('(max-width:' + (d.dataset.bp || 820) + 'px)').matches;
function openFrames(d) {
  if (isSheet(d)) return [{ transform: 'translateY(100%)' }, { transform: 'none' }];
  if (d.dataset.side != null) return [{ transform: 'translateX(calc(100% + 24px))' }, { transform: 'none' }];
  return [{ opacity: 0, transform: 'translateY(12px) scale(.96)' }, { opacity: 1, transform: 'none' }];
}
function closeFrames(d) {
  const t = getComputedStyle(d).transform;
  if (isSheet(d)) return [{ transform: t === 'none' ? 'none' : t }, { transform: 'translateY(100%)' }];
  if (d.dataset.side != null) return [{ transform: 'none' }, { transform: 'translateX(calc(100% + 24px))' }];
  return [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96)' }];
}
/* ── shared element: the window grows out of the card that opened it ──
   One box changing shape rather than a card and a window: the dialog starts drawn exactly
   over the card's rectangle (translate + scale from its own top left) with the card's
   corner, and opens out to its own place. Its contents arrive a beat later, so the
   stretched first frames show surface, not squashed text. Closing runs it back into the
   card if the card is still on screen. */
const source = new WeakMap();
function morphFrames(d, from) {
  const a = from.getBoundingClientRect(), b = d.getBoundingClientRect();
  if (!a.width || !b.width || a.bottom < 0 || a.top > innerHeight) return null;
  const sx = a.width / b.width, sy = a.height / b.height;
  return [{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${sx},${sy})`, borderRadius: `${28 / sx}px / ${28 / sy}px` },
          { transformOrigin: '0 0', transform: 'none', borderRadius: getComputedStyle(d).borderRadius }];
}
export function openWin(d, btn, from) {
  opener.set(d, btn || document.activeElement); source.set(d, from || null);
  d.classList.remove('closing'); d.style.transform = ''; d.style.removeProperty('--scrim');
  if (!d.open) d.showModal();
  if (still) return;
  const m = from && morphFrames(d, from);
  if (m) {
    d.animate(m, { duration: 560, easing: 'cubic-bezier(.2,.9,.22,1)' });
    for (const c of d.children) c.animate([{ opacity: 0 }, { opacity: 0, offset: .35 }, { opacity: 1 }], { duration: 560, easing: 'ease-out' });
    return;
  }
  const s = isSheet(d); d.animate(openFrames(d), { duration: s ? 520 : 480, easing: s ? 'cubic-bezier(.2,1.1,.3,1)' : 'cubic-bezier(.34,1.36,.64,1)' });
}
export function closeWin(d) {
  if (!d.open || d.classList.contains('closing')) return; d.classList.add('closing');
  const done = () => { d.classList.remove('closing'); d.close(); d.style.transform = ''; d.style.removeProperty('--scrim'); const b = opener.get(d); if (b && b.isConnected) b.focus({ preventScroll: true }) };
  if (still) return done();
  const from = source.get(d), m = from && from.isConnected && !d.classList.contains('dragging') && d.style.transform === '' && morphFrames(d, from);
  if (m) {
    for (const c of d.children) c.animate([{ opacity: 1 }, { opacity: 0, offset: .4 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
    const a = d.animate(m.slice().reverse(), { duration: 300, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    a.onfinish = () => { a.cancel(); d.getAnimations({ subtree: true }).forEach(x => x.cancel()); done() };
    return;
  }
  const s = isSheet(d), a = d.animate(closeFrames(d), { duration: s ? 260 : d.dataset.side != null ? 240 : 180, easing: OUT_IN, fill: 'forwards' });
  a.onfinish = () => { a.cancel(); done() };
}
/* a window takes over Esc and backdrop clicks so it can close with its own motion */
export function wireWin(d) {
  d.addEventListener('cancel', e => { e.preventDefault(); closeWin(d) });
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) closeWin(d) });
  dragAway(d);
}

/* drag a sheet down to put it away: from anywhere that is not a control, as long as its content is scrolled to the top */
const NO_DRAG = 'button,input,textarea,select,a,canvas,label,.seg,.vseg,.step';
function dragAway(d) {
  let y0 = null, x0 = 0, dy = 0, live = false, lastY = 0, lastT = 0, vel = 0;
  const scroller = () => d.querySelector('[data-scroll]') || d;
  const begin = (x, y, t) => {
    if (!isSheet(d) || !d.open || d.classList.contains('closing')) return false;
    const handle = t.closest('.grab,.chead');
    if (!handle && (t.closest(NO_DRAG) || scroller().scrollTop > 0)) return false;
    y0 = y; x0 = x; dy = 0; live = false; vel = 0; lastY = y; lastT = performance.now(); return true;
  };
  const move = (x, y, e) => {
    if (y0 == null) return; const ddy = y - y0;
    if (e && e.cancelable && ddy > 0 && scroller().scrollTop <= 0) e.preventDefault();
    if (!live) {
      if (Math.abs(x - x0) > 10 && Math.abs(x - x0) > Math.abs(ddy)) { y0 = null; return }
      if (ddy < -6) { y0 = null; return }
      if (ddy < 6) return;
      live = true; y0 = y; d.classList.add('dragging');
    }
    const now = performance.now(); vel = (y - lastY) / Math.max(1, now - lastT); lastY = y; lastT = now;
    dy = Math.max(0, y - y0); d.style.transform = 'translateY(' + dy + 'px)';
    d.style.setProperty('--scrim', String(Math.max(0, 1 - dy / (d.offsetHeight || 400))));
  };
  const end = () => {
    if (y0 == null) return; const was = live; y0 = null; live = false; if (!was) return; d.classList.remove('dragging');
    if (dy > Math.min(120, d.offsetHeight * .3) || vel > .55) { closeWin(d); return }
    d.style.removeProperty('--scrim');
    if (!still) d.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.34,1.4,.64,1)' });
    d.style.transform = '';
  };
  d.addEventListener('touchstart', e => { if (e.touches.length === 1) begin(e.touches[0].clientX, e.touches[0].clientY, e.target); else y0 = null }, { passive: true });
  d.addEventListener('touchmove', e => { if (y0 != null) move(e.touches[0].clientX, e.touches[0].clientY, e) }, { passive: false });
  d.addEventListener('touchend', end); d.addEventListener('touchcancel', end);
  d.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' && begin(e.clientX, e.clientY, e.target)) d.setPointerCapture(e.pointerId) });
  d.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') move(e.clientX, e.clientY, null) });
  d.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') end() });
  d.addEventListener('pointercancel', e => { if (e.pointerType !== 'touch') end() });
}

/* ---------- a row leaves: it folds shut before the rest moves up ---------- */
export function collapse(el, cb) {
  if (still || !el) return cb();
  const h = el.offsetHeight; el.style.overflow = 'hidden';
  el.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0, paddingTop: 0, paddingBottom: 0 }], { duration: 240, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).onfinish = cb;
}
