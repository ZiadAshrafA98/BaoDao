/* Search, in the top bar.

   Two parts:
   - read(): turns what someone types, a dish name or a plain sentence like "something spicy with chicken, I'm allergic to
     peanuts", into wants (chicken, spicy, noodles...) and allergens to avoid. A small word list, run on the phone: instant,
     free, works offline, and nothing typed leaves the page. Seven dishes do not need a language model.
   - mountSearch(): the magnifier that grows into the field (Seek, below), and the results under it with the page blurred.

   Allergies are never loosened to find "something": a dish with an avoided allergen is left out and named, with the reason. */

/* ── the word list ─────────────────────────────────────────────────────────────────────────────────────────────────── */
const ALW = {peanuts: /\bpea?nuts?\b|\bnuts?\b/, gluten: /\bgluten\b|\bwheat\b|\bceliac\b|\bcoeliac\b/, egg: /\beggs?\b/, sesame: /\bsesame\b/, soy: /\bsoy[a]?\b/};
/* a clause that says "without": no, free, allergic, can't eat... */
const NEG = /\bno\b|\bnot\b|\bwithout\b|\bfree\b|allerg|intoleran|can'?t|cannot|\bavoid|\bhate\b|\bexcept\b/;
const WANT = [
  ['chicken', /\bchick(en|in)s?\b|\bpoultry\b/],
  ['beef', /\bbeef\b|\bsteak\b|\bred meat\b/],
  ['meat', /\bmeat\b/],
  ['noodles', /\bnoodles?\b|\blo ?mein\b|\bpasta\b/],
  ['rice', /\brice\b/],
  ['dumplings', /\bdumplings?\b|\bpotstickers?\b|\bgyoza\b/],
  ['spicy', /\bspic[ey]\b|\bhot\b|\bchil+i(es)?\b|\bfiery\b|\bkick\b/],
  ['sweet', /\bsweet\b/],
  ['sour', /\bsour\b|\btangy\b/],
  ['crispy', /\bcrisp(y)?\b|\bcrunchy\b|\bfried\b/],
  ['light', /\blight\b|\blow.?cal(orie)?s?\b|\bhealthy\b/],
  ['protein', /\bprotein\b|\bgym\b|\bbulk(ing)?\b/],
  ['cheap', /\bcheap(est)?\b|\bbudget\b|\baffordable\b/],
];
const MILD = /\bmild\b|not (too |very |that )?spicy|\bno spice\b|\bnot hot\b/;
export const LABEL = {chicken: 'Chicken', beef: 'Beef', meat: 'Meat', noodles: 'Noodles', rice: 'Rice', dumplings: 'Dumplings', spicy: 'Spicy', mild: 'Not too spicy',
  sweet: 'Sweet', sour: 'Sour', crispy: 'Crispy', light: 'Lighter', protein: 'High protein', cheap: 'Under 200 EGP', soysauce: 'Soy sauce'};

/* what a dish is, from what the menu already says about it */
const facts = d => {
  const t = (d.hook + ' ' + d.desc).toLowerCase(), m = d.meat.toLowerCase();
  return {
    chicken: m.includes('chicken') || (d.opts || []).some(o => o.k === 'chicken'),
    beef: m.includes('beef'), meat: m.includes('beef') || (d.opts || []).some(o => o.k === 'meat'),
    noodles: !d.opts && /noodle/.test(t), rice: (d.opts || []).some(o => o.k === 'rice'), dumplings: /dumpling/.test(t),
    spicy: d.spice >= 2, mild: d.spice <= 1, sweet: /sweet/.test(t), sour: /sour|tangy/.test(t), crispy: /crisp|crunch|pan-fried/.test(t),
    light: d.n[0] <= 700, protein: d.n[1] >= 50, cheap: d.price < 200, soysauce: d.al.includes('soy'),
  };
};
/* a dish named outright: "kung pao", "beijing", "lo mein" */
const named = (d, q) => {
  const words = (d.en + ' ' + d.id).toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !['chicken', 'pieces', 'with'].includes(w));
  return words.some(w => q.includes(w)) || q.includes(d.zh);
};

export function read(q) {
  const s = ' ' + q.toLowerCase().replace(/[’']/g, "'") + ' ', want = new Set(), no = new Set(), avoid = new Set();
  let pos = '', any = false;
  /* clause by clause, so "soy sauce, gluten free" wants soy and avoids gluten */
  for (const cl of s.split(/[,;.!?]|\bbut\b|\band\b(?=\s*(?:no|not|without|i'?m|i am|allerg|can'?t))/)) {
    const neg = NEG.test(cl), alg = Object.values(ALW).some(r => r.test(cl)), mild = MILD.test(cl);
    for (const [k, r] of Object.entries(ALW)) if (r.test(cl)) neg ? no.add(k) : k === 'soy' && want.add('soysauce');
    if (mild) want.add('mild');
    /* "no beef" says without about something that is not an allergen: beef is then avoided, not wanted.
       "chicken without peanuts" still wants chicken. */
    const off = neg && !alg && !mild;
    for (const [k, r] of WANT) if (r.test(cl) && !(k === 'spicy' && mild)) (off ? avoid : want).add(k);
    if (!off) { pos += cl + ' '; if (/\bor\b/.test(cl)) any = true }
  }
  if (want.has('beef')) want.delete('meat');
  return {want: [...want], no: [...no], avoid: [...avoid], any, pos};
}

/* the dishes for a query: hits, the near misses an allergy took out, and whether anything was understood at all */
export function find(D, q, drop = new Set()) {
  const p = read(q);
  p.want = p.want.filter(w => !drop.has(w)); p.no = p.no.filter(a => !drop.has('no-' + a)); p.avoid = p.avoid.filter(w => !drop.has('x-' + w));
  /* "meat or soy sauce" is either; "spicy chicken" is both */
  const fits = d => { const f = facts(d); return (p.want.length ? (p.any ? p.want.some(w => f[w]) : p.want.every(w => f[w])) : true) && !p.avoid.some(w => f[w]) };
  const byName = D.filter(d => named(d, p.pos));
  let pool = byName.length && !p.want.length ? byName.filter(fits) : D.filter(fits);
  /* nothing understood and nothing named: try the words against the descriptions before giving up */
  const understood = p.want.length + p.no.length + p.avoid.length + byName.length > 0;
  if (!understood) {
    const words = q.toLowerCase().split(/\W+/).filter(w => w.length > 2);
    pool = words.length ? D.filter(d => words.some(w => (d.en + ' ' + d.hook + ' ' + d.desc).toLowerCase().includes(w))) : D;
  }
  const hits = pool.filter(d => !p.no.some(a => d.al.includes(a))), out = pool.filter(d => !hits.includes(d));
  return {p, hits, out, understood: understood || pool.length > 0};
}

/* ── Seek ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
   Adapted from the Search ("Seek") component by Bencho (bencho.dev), MIT licence: bencho.dev/licence. Ported from React to
   plain DOM for this site; the reasoning below is the original's, trimmed of the notes about its own demo wall, with the
   changes for living in a top bar marked "here".

   A search icon that becomes a search field.

   ONE OBJECT, NOT TWO. Everything here follows from that. The obvious build is an icon that fades out and an input that
   fades in, and it is obvious because it is easy — but two things swapping is never mistaken for one thing changing,
   however well the crossfade is tuned. So there is a single box whose WIDTH is the state, and the icon and the field are
   both inside it the whole time.

   Which turns the interesting problems into geometry rather than choreography:

   · The lens never moves relative to the box. It sits at a fixed inset from the left edge, and at the closed width that
     inset happens to centre it. So one number is both "centred in a circle" and "aligned in a field".

   · HERE the box grows from its RIGHT edge, not its middle. In the original it sits alone in a frame and growing from the
     middle keeps the composition centred. In a bar it sits beside the theme switch and the bag, which must not move, so
     its right edge is pinned and it opens over the links (desktop) or the name (phone), which fade as it comes. The lens
     travelling left is then the field reaching out of the button.

   · Height never changes and the corner is fully round at every width, so the SHAPE is one rule rather than a tween with
     two ends. At the shut width it is a circle and open it is a pill, and those are the same statement.

   The press is a real beat. A click compresses the object for a moment before it expands, because a thing that yields
   before it moves reads as having been pushed, and a thing that only moves reads as having been triggered. */

/* 0..100 into the two numbers a spring actually has. The pair is chosen by DAMPING RATIO and then written back as
   stiffness and decay, because the ratio is the thing a person is actually setting.
     zeta = -ln(d) / (2 * sqrt(k))
     0   → zeta ~0.85, heavy, arrives without a ring
     50  → zeta ~0.41
     100 → zeta ~0.20, lively, two visible rebounds */
const springOf = tune => ({
  /* stiffness: how hard it is pulled toward the target */
  k: 0.08 + (tune / 100) * 0.16,
  /* decay, per frame: how much of the velocity survives */
  d: 0.62 + (tune / 100) * 0.2,
});
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* Frames, not milliseconds. `dt` is expressed in sixtieths of a second and the damping is RAISED to it rather than
   multiplied by it, so a dropped frame decays the same amount of energy as the two frames it replaced. Multiplying is the
   version that makes a spring behave differently on a busy page, which is the hardest kind of bug to see.

   Units matter. The snap threshold is absolute, so this works in pixels — a spring driven over 0..1 would be "settled"
   before it had visibly moved. The loop parks itself the moment the value has settled. */
function spring(set, tune) {
  let cur = 0, vel = 0, target = 0, raf = 0, prev = 0;
  const {k, d} = springOf(tune);
  const tick = t => {
    const dt = prev ? clamp((t - prev) / 16.67, 0, 2.5) : 1; prev = t;
    vel += (target - cur) * k * dt; vel *= Math.pow(d, dt); cur += vel * dt;
    if (Math.abs(target - cur) < 0.02 && Math.abs(vel) < 0.02) { cur = target; vel = 0; set(cur); raf = 0; return }
    set(cur); raf = requestAnimationFrame(tick);
  };
  return {
    /* continues from wherever it is, so an interrupted open closes from where it got to */
    to(v, instant) { target = v; if (instant) { cancelAnimationFrame(raf); raf = 0; cur = v; vel = 0; set(v); return } if (!raf) { prev = 0; raf = requestAnimationFrame(tick) } },
    jump(v) { cur = target = v; vel = 0; set(v) },
    get value() { return cur },
  };
}

/* the closed object: a circle, so the width IS the height. Here it matches the bar's own round buttons, 40 beside the
   theme switch on wide screens and 44 beside the chopsticks on a phone. */
const SHUT = () => matchMedia('(max-width:620px)').matches ? 44 : 40;
/* the lens. Every round icon button sits between 0.44 and 0.50 of its button; 20 on 40-44 is in with them. The svg is an
   18-unit viewBox, so stroke 1.5 is 0.0833 of the glyph, the same weight as a 2-on-24 icon. */
const LENS = 20;

const MAG = '<svg class="sek-lens" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.6" cy="7.6" r="5.4"/><path d="M11.6 11.6 L15.4 15.4"/></svg>';
const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg>';
const TRY = ['Spicy, no peanuts', 'Noodles', 'Something with beef', 'I can’t eat egg', 'High protein'];

export function mountSearch({D, ALG, SPICE, B, egp, esc, addItem, defOpt, openDish, whatsapp, still}) {
  const bar = document.querySelector('header .bar'), anchor = document.getElementById('themeBtn');
  if (!bar || !anchor) return;
  const head = bar.closest('header'), phone = () => matchMedia('(max-width:620px)').matches;
  /* the magnet reaches for a mouse, never a finger */
  const fine = matchMedia('(hover:hover) and (pointer:fine)');

  const sek = document.createElement('div');
  sek.className = 'sek';
  sek.innerHTML = '<div class="sek-skin">' + MAG + '<input class="sek-field" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" ' +
    'placeholder="Search, or ask: spicy, no peanuts" aria-label="Search the menu" aria-controls="sres" tabindex="-1">' +
    '<button class="sek-clear" type="button" aria-label="Clear search" tabindex="-1">' + X + '</button>' +
    '<button class="sek-hit" type="button" aria-label="Search the menu" aria-expanded="false" aria-controls="sres"></button></div>';
  anchor.before(sek);
  const skin = sek.querySelector('.sek-skin'), field = sek.querySelector('.sek-field'), hit = sek.querySelector('.sek-hit'), clear = sek.querySelector('.sek-clear');

  const scrim = document.createElement('div'); scrim.className = 'sres-scrim'; scrim.hidden = true;
  const pane = document.createElement('section'); pane.className = 'sres'; pane.id = 'sres'; pane.hidden = true; pane.setAttribute('aria-label', 'Search results'); pane.setAttribute('data-lenis-prevent', '');
  pane.innerHTML = '<div class="sres-in"></div>';
  document.body.append(scrim, pane);
  const inner = pane.firstChild;

  let open = false, span = 300, beat = 0, rest = 0, drop = new Set(), lastKey = '';

  /* ── the width is the state ──────────────────────────────────────────────────────────────────────────────────────────
     Tuned toward the firm end: this is a control, and a control that wobbles reads as decoration. What the spring is for
     here is the tiny overshoot at the end — enough that the object arrives rather than stops, and not enough to notice as
     a bounce. Everything else (the field's fade, the name or links giving way) is derived from how far through it is. */
  const paint = w => {
    const s = SHUT(), p = clamp((w - s) / Math.max(1, span - s), 0, 1);
    sek.style.setProperty('--w', Math.max(s, w).toFixed(2) + 'px');
    sek.style.setProperty('--p', p.toFixed(3));
    /* the placeholder and the caret arrive in the last third, once there is somewhere for them to be */
    sek.style.setProperty('--say', clamp((p - 0.55) / 0.45, 0, 1).toFixed(3));
    head.style.setProperty('--sp', p.toFixed(3));
  };
  const w = spring(paint, 30);
  w.jump(SHUT());

  /* how wide open is: over the links on a wide screen, out to the name's edge on a phone */
  const measure = () => {
    const s = sek.getBoundingClientRect(), b = bar.getBoundingClientRect(), brand = bar.querySelector('.brand').getBoundingClientRect();
    span = phone() ? Math.round(s.right - Math.max(b.left + 10, brand.left)) : Math.min(340, Math.round(s.right - b.left - 300));
    span = Math.max(SHUT() + 120, span);
  };

  /* ── the magnet ──────────────────────────────────────────────────────────────────────────────────────────────────────
     Measured from the slot, which never moves, and not from the object, which does. A vector read off a thing the vector
     is currently displacing is a feedback loop: it converges, but by ringing. A FEW PIXELS: past about seven the object
     stops acknowledging you and starts being dragged around. Here it is turned down, as it sits in a row of other
     controls. Off entirely once open — a field that drifts while you click into it is a field fighting you. */
  {
    let raf = 0, at = {x: 0, y: 0};
    const publish = () => { raf = 0; skin.style.setProperty('--lx', at.x.toFixed(2) + 'px'); skin.style.setProperty('--ly', at.y.toFixed(2) + 'px') };
    const set = v => { at = v; if (!raf) raf = requestAnimationFrame(publish) };
    document.addEventListener('pointermove', e => {
      if (open || still || !fine.matches || e.pointerType !== 'mouse') return;
      const b = sek.getBoundingClientRect(), dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2), dd = Math.hypot(dx, dy), R = 90;
      if (dd > R) { if (at.x || at.y) set({x: 0, y: 0}); return }
      const pull = (1 - dd / R) ** 1.4 * 3;
      set({x: dx / (dd || 1) * pull, y: dy / (dd || 1) * pull});
    }, {passive: true});
    document.addEventListener('pointerleave', () => set({x: 0, y: 0}));
  }

  /* ── opening ─────────────────────────────────────────────────────────────────────────────────────────────────────────
     Compress, then expand, then focus. 90ms is long enough to be felt as the object yielding and short enough that nobody
     waits for it. Focus lands with the expansion rather than at the end of it, so the caret is already there when the
     field arrives. (The original keeps a phone's keyboard down because it is a demo block on a wall; this one is a real
     search, so the keyboard comes up.) */
  const start = () => {
    if (open) return;
    sek.dataset.press = 'true';
    clearTimeout(beat);
    /* focus inside the tap itself, so a phone raises its keyboard; the field is see-through until --say lets it show */
    field.tabIndex = 0; field.focus({preventScroll: true});
    beat = setTimeout(() => { delete sek.dataset.press; show() }, still ? 0 : 90);
  };
  const show = () => {
    open = true; measure(); skin.style.setProperty('--lx', '0px'); skin.style.setProperty('--ly', '0px');
    sek.dataset.open = 'true'; head.classList.add('seeking'); hit.setAttribute('aria-expanded', 'true');
    w.to(span, still);
    place(); render(true);
    scrim.hidden = false; pane.hidden = false;
    if (!still) {
      scrim.animate([{opacity: 0}, {opacity: 1}], {duration: 360, easing: 'cubic-bezier(.22,1,.36,1)'});
      pane.animate([{opacity: 0, transform: 'translateY(-10px) scale(.98)'}, {opacity: 1, transform: 'none'}], {duration: 420, delay: 60, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards'});
    }
  };
  /* Away with nothing typed and it goes back. Away with something typed it stays open only while you are still inside it;
     Escape, the clear button and a tap on the blurred page always close. */
  const hide = (refocus) => {
    if (!open) return;
    open = false; delete sek.dataset.open; head.classList.remove('seeking'); hit.setAttribute('aria-expanded', 'false');
    field.value = ''; drop.clear(); lastKey = ''; field.tabIndex = -1;
    if (document.activeElement === field) field.blur();
    w.to(SHUT(), still);
    const done = () => { scrim.hidden = true; pane.hidden = true };
    if (still) done();
    else {
      scrim.animate([{opacity: 1}, {opacity: 0}], {duration: 220, easing: 'ease-in'});
      pane.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: 'translateY(-6px) scale(.98)'}], {duration: 200, easing: 'cubic-bezier(.4,0,1,1)'}).onfinish = () => { if (!open) done() };
    }
    if (refocus) hit.focus({preventScroll: true});
  };

  hit.addEventListener('click', start);
  clear.addEventListener('click', () => { if (field.value) { field.value = ''; drop.clear(); render(); field.focus() } else hide(true) });
  scrim.addEventListener('click', () => hide());
  /* the blurred page does not scroll underneath */
  scrim.addEventListener('wheel', e => e.preventDefault(), {passive: false});
  scrim.addEventListener('touchmove', e => e.preventDefault(), {passive: false});
  field.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); hide(true) } if (e.key === 'Enter') { e.preventDefault(); field.blur() } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open) hide(true) });
  document.addEventListener('focusin', e => { if (open && !field.value.trim() && !sek.contains(e.target) && !pane.contains(e.target)) hide() });
  addEventListener('resize', () => { if (open) { measure(); w.to(span, true); place() } else w.jump(SHUT()) });

  /* the lens acknowledges typing without performing it — one short beat per burst, not one per character */
  field.addEventListener('input', () => {
    sek.dataset.busy = 'true'; clearTimeout(rest); rest = setTimeout(() => delete sek.dataset.busy, 340);
    drop.clear(); render();
  });

  /* under the bar, lined up with its right end on a wide screen, edge to edge on a phone */
  function place() {
    const h = head.querySelector('.bar').getBoundingClientRect(), s = sek.getBoundingClientRect(), cart = document.getElementById('openCart');
    const top = Math.round(h.bottom + 10); pane.style.top = top + 'px'; pane.style.setProperty('--top', top + 'px');
    if (phone()) { pane.style.left = '10px'; pane.style.right = '10px'; pane.style.width = '' }
    else {
      const r = Math.max(s.right, cart && cart.offsetParent ? cart.getBoundingClientRect().right : 0);
      pane.style.left = ''; pane.style.width = Math.min(620, innerWidth - 32) + 'px'; pane.style.right = Math.max(16, Math.round(innerWidth - r)) + 'px';
    }
  }

  const sm = id => B + 'photos/' + id + '-sm.jpg';
  const algs = d => d.al.map(a => ALG[a].replace(' (gluten)', '')).join(', ');
  const card = d => '<article class="sres-card" data-id="' + d.id + '">' +
    '<button class="sres-open" type="button" aria-label="' + esc(d.en) + ', ' + egp(d.price) + '. Open details"><img src="' + sm(d.id) + '" alt="" loading="lazy" decoding="async" width="360" height="360"></button>' +
    '<h3>' + esc(d.en) + '</h3><p>' + SPICE[d.spice] + ' · ' + algs(d) + '</p>' +
    '<div class="sres-f"><b>' + egp(d.price) + '</b><button class="sres-add" type="button" aria-label="Add ' + esc(d.en) + ' to your order"><span class="i">' + PLUS + '</span><span class="i ok">' + TICK + '</span></button></div></article>';
  const chip = (k, txt, no) => '<button class="sres-chip' + (no ? ' no' : '') + '" type="button" data-k="' + k + '" aria-label="Remove ' + txt + '">' + txt + X + '</button>';
  const why = (d, p) => { const a = p.no.filter(x => d.al.includes(x)).map(x => ALG[x].replace(' (gluten)', '').toLowerCase()); return esc(d.en) + ' is left out: it has ' + a.join(' and ') + '.' };

  function render(first) {
    const q = field.value.trim(), key = q + '|' + [...drop].join(',');
    if (!first && key === lastKey) return; lastKey = key;
    let html;
    if (!q) html = '<div class="sres-try"><span>Try</span><div>' + TRY.map(t => '<button type="button" data-q="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div></div>';
    else {
      const r = find(D, q, drop), {p} = r;
      const chips = p.want.map(k => chip(k, LABEL[k])).join('') + p.avoid.map(k => chip('x-' + k, 'No ' + LABEL[k].toLowerCase(), true)).join('') + p.no.map(a => chip('no-' + a, 'No ' + ALG[a].toLowerCase(), true)).join('');
      html = (chips ? '<div class="sres-chips">' + chips + '</div>' : '');
      if (r.hits.length) html += '<p class="sres-n" aria-live="polite">' + (r.hits.length === D.length ? 'All ' + D.length + ' dishes' : r.hits.length + (r.hits.length === 1 ? ' dish' : ' dishes')) + '</p><div class="sres-cards">' + r.hits.map(card).join('') + '</div>';
      /* a few near misses are named one by one; many are one line, so the reason is never a wall of text */
      if (r.out.length && r.out.length <= 2) html += r.out.map(d => '<p class="sres-out"><img src="' + sm(d.id) + '" alt="">' + why(d, p) + '</p>').join('');
      else if (r.out.length && r.hits.length) html += '<p class="sres-out">' + r.out.length + ' more ' + (r.out.length === 1 ? 'dish is' : 'dishes are') + ' left out for ' + p.no.map(a => ALG[a].toLowerCase()).join(' and ') + '.</p>';
      if (!r.hits.length) {
        const gl = p.no.includes('gluten') && D.every(d => d.al.includes('gluten'));
        const msg = 'Hi Bao Dao! I’m looking for something: ' + q;
        html += '<div class="sres-none" aria-live="polite"><h3>' + (gl ? 'No gluten-free dishes yet' : r.understood ? 'Nothing matches all of that' : 'Nothing called that on the menu') + '</h3><p>' +
          (gl ? 'Every dish on the menu has wheat today, most of it in the soy sauce. We’d rather tell you than guess.' : r.understood ? 'Remove a word above, or ask the kitchen: they can often adjust a dish.' : 'Try a dish, a meat, or how spicy you like it.') +
          '</p><div class="sres-acts"><a class="sres-btn" href="https://wa.me/' + whatsapp + '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener">Ask the kitchen on WhatsApp</a></div></div>';
      }
    }
    const h0 = pane.hidden ? 0 : inner.offsetHeight;
    inner.innerHTML = html;
    /* nothing jumps: the panel glides to its new height, and new cards rise in */
    if (!still && !pane.hidden && h0) {
      const h1 = inner.offsetHeight;
      if (Math.abs(h1 - h0) > 2) pane.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], {duration: 300, easing: 'cubic-bezier(.22,1,.36,1)'});
    }
    if (!still) [...inner.querySelectorAll('.sres-card,.sres-try button,.sres-none,.sres-out')].forEach((el, i) =>
      el.animate([{opacity: 0, transform: 'translateY(8px)', filter: 'blur(3px)'}, {opacity: 1, transform: 'none', filter: 'none'}], {duration: 420, delay: Math.min(i, 6) * 40, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards'}));
  }

  pane.addEventListener('click', e => {
    const t = e.target.closest('button,a'); if (!t) return;
    if (t.dataset.q) { field.value = t.dataset.q; drop.clear(); render(); field.focus(); return }
    if (t.classList.contains('sres-chip')) { drop.add(t.dataset.k); render(); return }
    const c = t.closest('.sres-card');
    if (t.classList.contains('sres-add') && c) {
      addItem(c.dataset.id, defOpt(c.dataset.id), 1);
      t.classList.add('done'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('done'), 1300); return;
    }
    if (t.classList.contains('sres-open') && c) { const id = c.dataset.id; hide(); setTimeout(() => openDish(id, false, null), still ? 0 : 160) }
  });

  /* fonts and the island settle after load; the shut size follows the breakpoint */
  matchMedia('(max-width:620px)').addEventListener('change', () => { if (!open) w.jump(SHUT()) });
  return {open: start, close: hide};
}
