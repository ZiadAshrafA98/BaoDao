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
/* true until the intro lets the page show: nothing is seen yet, so nothing needs measuring (each read cost a whole page layout) */
function covered(){const c=document.documentElement.classList;return c.contains('intro')&&!c.contains('i-nav')&&!document.querySelector('dialog[open]')}
export function blurSwap(el, txt) {
  if (!el) return; const cur = el.dataset.t ?? el.textContent; if (cur === txt) return; el.dataset.t = txt;
  if(still||covered()||!el.offsetParent) { el.textContent = txt; return }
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
  /* the highlight is measured from its option; when the switch changes size (window resized, font arrives, scrollbar appears,
     or it was measured while hidden) it is measured again in place, without sliding */
  if (!el._ro && window.ResizeObserver) { let w = -1; el._ro = new ResizeObserver(() => { if (el.offsetWidth !== w) { w = el.offsetWidth; seg(el, false) } }); el._ro.observe(el) }
  const on = el.querySelector('button[aria-pressed="true"]'); /* skipped under the intro, so placed as soon as the page starts to show */if(covered()){if(!el._cv){el._cv=1;(window.__introBuild||Promise.resolve()).then(()=>{el._cv=0;if(!covered())seg(el,false)})}return}
if(!on||!el.offsetParent) return;
  if (!animate) el.classList.add('no-anim');
  th.style.width = on.offsetWidth + 'px'; th.style.transform = 'translateX(' + on.offsetLeft + 'px)';
  if (!animate) { void th.offsetWidth; el.classList.remove('no-anim') }
}

/* ---------- content rises in, one piece after another ---------- */
export function stagger(els) {
  let i = 0; for (const el of els) { if (el.hidden) continue; el.classList.add('stag'); el.style.setProperty('--i', i++); el.style.setProperty('--d', el.closest('dialog.morphing') ? '260ms' : '0ms'); if (still) continue; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '' }
}

/* ---------- windows ---------- */
const opener = new WeakMap();
const isSheet = d => matchMedia('(max-width:' + (d.dataset.bp || 820) + 'px)').matches;
/* phones: the window is a big floating card (small even margin all round); it rises in from slightly below and grows a touch */
function openFrames(d) {
  if (isSheet(d)) return [{ opacity: 0, transform: 'translateY(48px) scale(.94)' }, { opacity: 1, transform: 'none' }];
  if (d.dataset.side != null) return [{ transform: 'translateX(calc(100% + 24px))' }, { transform: 'none' }];
  return [{ opacity: 0, transform: 'translateY(12px) scale(.96)' }, { opacity: 1, transform: 'none' }];
}
function closeFrames(d) {
  const t = getComputedStyle(d).transform;
  /* dragged down: it carries on down and off the screen; otherwise it sinks back and fades */
  if (isSheet(d)) return t === 'none' ? [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(32px) scale(.96)' }] : [{ transform: t }, { transform: 'translateY(calc(100dvh))' }];
  if (d.dataset.side != null) return [{ transform: 'none' }, { transform: 'translateX(calc(100% + 24px))' }];
  return [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96)' }];
}
/* ── shared element: the card opens into the window (desktop only; phones get a plain sheet) ──
   Only the card's surface grows: the window is revealed through a clip that starts as the card's
   rectangle and corner, while everything inside it stays hidden, so nothing is ever seen cut off.
   The plate travels alone: a picture of the card's plate flies to its place in the window, and the
   live 3D view stays hidden until it lands, then the two cross over, so there is only ever one plate.
   The window's content fades in once the surface is nearly full size. Closing runs it back. */
const source = new WeakMap();
const EASE_OPEN = 'cubic-bezier(.2,.9,.22,1)', EASE_SHUT = 'cubic-bezier(.4,0,.2,1)', EASE_LAND = 'cubic-bezier(.3,0,.1,1)';
function clipFor(d, card) {
  const a = card.getBoundingClientRect(), b = d.getBoundingClientRect();
  if (!a.width || !b.width || a.bottom < 0 || a.top > innerHeight) return null;
  const r = getComputedStyle(d).borderRadius, rc = Math.min(parseFloat(getComputedStyle(card).borderRadius) || 28, a.height / 2, a.width / 2);
  return [`inset(${a.top - b.top}px ${b.right - a.right}px ${b.bottom - a.bottom}px ${a.left - b.left}px round ${rc}px)`, `inset(0px 0px 0px 0px round ${r})`];
}
function snapshot(media) {
  if (!media) return null;
  try { return media.tagName === 'CANVAS' ? media.toDataURL('image/png') : media.currentSrc || media.src } catch (e) { return null }
}
/* the plate's box inside the window's view: centred, the card's picture shape, nearly full width */
function landing(target, a) {
  const t = target.getBoundingClientRect(), k = Math.min(t.width * .92 / a.width, t.height * .78 / a.height);
  const w = a.width * k, h = a.height * k; return { left: t.left + (t.width - w) / 2, top: t.top + (t.height - h) / 2, width: w, height: h };
}
function fly(d, media, from, to, ms, ease, fadeOut, fadeAt = .8) {
  const src = snapshot(media); if (!src) return null;
  const im = document.createElement('img'); im.src = src; im.className = 'flyplate'; im.alt = '';
  Object.assign(im.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px' });
  d.appendChild(im);
  const dx = to.left - from.left, dy = to.top - from.top, sx = to.width / from.width, sy = to.height / from.height;
  const frames = [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})`, opacity: 1, offset: fadeOut === true ? fadeAt : 1 }];
  if (fadeOut === true) frames.push({ transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})`, opacity: 0 });
  const an = im.animate(frames, { duration: ms, easing: ease, fill: 'forwards' });
  /* 'over': stay solid until landed, then fade away on top of the live view that is already there */
  an.onfinish = fadeOut === 'over' ? () => { im.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' }).onfinish = () => im.remove() } : () => im.remove();
  return an;
}
const hideIn = (d, on) => d.classList.toggle('m-hide', on);
/* a button that becomes the window (the order pill): its own words stay on the growing surface for a moment and melt away,
   and come back as it shrinks home, so the pill and the window are one thing changing shape */
function ghost(d, el, back, ms) {
  const a = el.getBoundingClientRect(), g = el.cloneNode(true); g.removeAttribute('id'); g.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
  g.className += ' m-ghost'; g.style.visibility = 'visible'; g.setAttribute('aria-hidden', 'true'); g.tabIndex = -1;
  /* the copy keeps the pill's own layout (it is styled as part of the bar, which the copy is not inside) */
  const cs = getComputedStyle(el); for (const k of ['display', 'justifyContent', 'alignItems', 'gap', 'paddingLeft', 'paddingRight', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'letterSpacing', 'boxSizing', 'borderRadius', 'whiteSpace']) g.style[k] = cs[k];
  Object.assign(g.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', minHeight: '0px' }); d.appendChild(g);
  const f = back ? [{ opacity: 0, filter: 'blur(5px)', offset: 0 }, { opacity: 0, filter: 'blur(5px)', offset: .5 }, { opacity: 1, filter: 'blur(0)' }] : [{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(5px)', offset: .28 }, { opacity: 0, filter: 'blur(5px)' }];
  const an = g.animate(f, { duration: ms, easing: 'linear', fill: 'forwards' }); return { an, g };
}
/* the transform that puts the window's live plate exactly over the card's plate (same size, same place) */
const clear = c => { const m = c.match(/rgba?\(([^,]+),([^,]+),([^,)]+)/); return m ? `rgba(${m[1]},${m[2]},${m[3]},0)` : 'transparent' };
function livePlate(from, back) {
  const p = from.live && from.plate && from.plate(back); if (!p) return null;
  const c = from.live.getBoundingClientRect(), { a, b } = p, k = a.width / b.width;
  from.live.style.transformOrigin = '0 0';
  const tx = a.left + a.width / 2 - (c.left + (b.left + b.width / 2 - c.left) * k), ty = a.top + a.height / 2 - (c.top + (b.top + b.height / 2 - c.top) * k);
  return `translate(${tx}px,${ty}px) scale(${k})`;
}
export function openWin(d, btn, from) {
  /* a close still running would shut the window as soon as it finishes: stop it first */
  if (d.classList.contains('closing')) { d.getAnimations({ subtree: true }).forEach(a => a.cancel()); d.querySelectorAll('.m-ghost,.flyplate').forEach(n => n.remove()); const f = source.get(d); if (f && f.pill) f.card.style.visibility = ''; d.classList.remove('morphing', 'm-hide') }
  opener.set(d, btn || document.activeElement); source.set(d, from || null);
  d.classList.remove('closing'); d.style.transform = ''; d.style.removeProperty('--scrim');
  if (!d.open) d.showModal();
  if (still) return;
  const clip = from && from.card && clipFor(d, from.card);
  if (clip) {
    d.classList.add('morphing'); hideIn(d, true);
    if (from.pill) { from.card.style.visibility = 'hidden'; const gh = ghost(d, from.card, false, 620); gh.an.finished.then(() => gh.g.remove(), () => gh.g.remove()) }
    const tgt = from.target; if (tgt) tgt.style.opacity = 0;
    /* the surface starts as the card itself, in the card's colour, and becomes the window as it grows */
    const bg = [getComputedStyle(from.card).backgroundColor, getComputedStyle(d).backgroundColor];
    if (from.pill) {
      /* the shape grows on the window's curve; the colour holds as the pill's for a beat, then turns slowly, so it never snaps */
      d.animate([{ clipPath: clip[0] }, { clipPath: clip[1] }], { duration: 620, easing: EASE_OPEN }).onfinish = () => d.classList.remove('morphing');
      d.animate([{ backgroundColor: bg[0] }, { backgroundColor: bg[0], offset: .12 }, { backgroundColor: bg[1], offset: .62 }, { backgroundColor: bg[1] }], { duration: 620, easing: 'linear' });
    } else
    d.animate([{ clipPath: clip[0], backgroundColor: bg[0] }, { clipPath: clip[1], backgroundColor: bg[1] }], { duration: 560, easing: EASE_OPEN }).onfinish = () => d.classList.remove('morphing');
    setTimeout(() => hideIn(d, false), 300);
    /* the live plate itself travels from the card, on the same curve as the clip, so there is only ever one plate */
    const lv = livePlate(from, false);
    if (lv) {
      if (tgt) tgt.style.opacity = ''; from.media.style.visibility = 'hidden';
      const an = from.live.animate([{ transform: lv }, { transform: 'none' }], { duration: 560, easing: EASE_OPEN });
      const show = () => { from.media.style.visibility = '' }; an.finished.then(show, show);
      return;
    }
    const land = () => { if (tgt) tgt.style.opacity = '' };
    const a = from.media && from.media.getBoundingClientRect();
    if (a && a.width && tgt) {
      from.media.style.visibility = 'hidden';
      const an = fly(d, from.media, a, (from.land && from.land(a)) || landing(tgt, a), 600, EASE_OPEN, 'over');
      const done = () => { from.media.style.visibility = ''; land() };
      if (an) an.finished.then(done, done); else done();
    } else land();
    return;
  }
  const s = isSheet(d); d.animate(openFrames(d), { duration: s ? 520 : 480, easing: s ? 'cubic-bezier(.2,1.1,.3,1)' : 'cubic-bezier(.34,1.36,.64,1)' });
}
export function closeWin(d) {
  if (!d.open || d.classList.contains('closing')) return; d.classList.add('closing');
  const done = () => { const f = source.get(d); if (f && f.pill) f.card.style.visibility = ''; d.classList.remove('closing', 'morphing', 'm-hide'); d.close(); d.style.transform = ''; d.style.removeProperty('--scrim'); const b = opener.get(d); if (b && b.isConnected) b.focus({ preventScroll: true }) };
  if (still) return done();
  const from = source.get(d), card = from && from.card;
  const clip = card && card.isConnected && !d.classList.contains('dragging') && d.style.transform === '' && clipFor(d, card);
  if (clip) {
    hideIn(d, true); if (from.scroller && from.scroller.scrollTop) { from.scroller.scrollTop = 0; from.scroller.dispatchEvent(new Event('scroll')) }
    d.classList.add('morphing');
    const tgt = from.target, lv = from.media && from.media.isConnected && livePlate(from, true);
    if (lv) {
      /* the card's words wait, then rise back in once the plate has landed, instead of popping in */
      card.classList.add('m-back');
      const mf = from.media.animate([{ opacity: 0 }, { opacity: 0, offset: .55 }, { opacity: 1 }], { duration: 520, easing: 'linear', fill: 'forwards' });
      const an = from.live.animate([{ transform: 'none' }, { transform: lv }], { duration: 520, easing: EASE_LAND, fill: 'forwards' });
      /* no hard swap at the end: over the last stretch the window goes see-through while its plate fades, so the card's own plate is already there underneath */
      const bg = [getComputedStyle(d).backgroundColor, getComputedStyle(card).backgroundColor], vw = from.live.parentElement, vb = getComputedStyle(vw).backgroundColor;
      const a = d.animate([{ clipPath: clip[1] }, { clipPath: clip[0] }], { duration: 520, easing: EASE_LAND, fill: 'forwards' });
      d.animate([{ backgroundColor: bg[0] }, { backgroundColor: bg[1], offset: .55 }, { backgroundColor: clear(bg[1]) }], { duration: 520, easing: 'linear', fill: 'forwards' });
      vw.animate([{ backgroundColor: vb }, { backgroundColor: vb, offset: .55 }, { backgroundColor: clear(vb) }], { duration: 520, easing: 'linear', fill: 'forwards' });
      from.live.animate([{ opacity: 1 }, { opacity: 1, offset: .62 }, { opacity: 0 }], { duration: 520, easing: 'linear', fill: 'forwards' });
      a.onfinish = () => { d.getAnimations({ subtree: true }).forEach(x => x.cancel()); mf.cancel(); done(); requestAnimationFrame(() => card.classList.remove('m-back')) };
      return;
    }
    if (from.media && tgt && from.media.isConnected) {
      const a = from.media.getBoundingClientRect();
      if (a.width) {
        from.media.style.visibility = 'hidden'; tgt.style.opacity = 0;
        const an = fly(d, from.media, (from.land && from.land(a)) || landing(tgt, a), a, 380, EASE_SHUT, false);
        const show = () => { from.media.style.visibility = ''; tgt.style.opacity = '' }; if (an) an.finished.then(show, show); else show();
      }
    }
    hideIn(d, true);
    const bg = [getComputedStyle(d).backgroundColor, getComputedStyle(card).backgroundColor], ms = from.pill ? 540 : 380;
    const gh = from.pill && ghost(d, card, true, ms);
    const a = d.animate(from.pill ? [{ clipPath: clip[1] }, { clipPath: clip[0] }] : [{ clipPath: clip[1], backgroundColor: bg[0] }, { clipPath: clip[0], backgroundColor: bg[1] }], { duration: ms, easing: from.pill ? EASE_LAND : EASE_SHUT, fill: 'forwards' });
    if (from.pill) d.animate([{ backgroundColor: bg[0] }, { backgroundColor: bg[0], offset: .3 }, { backgroundColor: bg[1], offset: .85 }, { backgroundColor: bg[1] }], { duration: ms, easing: 'linear', fill: 'forwards' });
    a.onfinish = () => { if (from.pill) card.style.visibility = ''; d.getAnimations().forEach(x => x.cancel()); if (gh) gh.g.remove(); done() };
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
