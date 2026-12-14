/* Search, in the top bar.

   Two parts:
   - read(): turns what someone types, a dish name or a plain sentence like "something spicy with chicken, I'm allergic to
     peanuts", into wants (chicken, spicy, noodles...) and allergens to avoid. A small word list, run on the phone: instant,
     free, works offline, and nothing typed leaves the page. Seven dishes do not need a language model.
   - mountSearch(): the magnifier that grows into the field (Seek, below), and the results under it with the page blurred.

   Allergies are never loosened to find "something": a dish with an avoided allergen is left out and named, with the reason. */

/* ── the word list ─────────────────────────────────────────────────────────────────────────────────────────────────── */
/* Arabic and Franco-Arabic ("fera5 mesh 7arra") are turned into the English words below before anything else is read, so
   "فراخ مش حارة" reads like "chicken not spicy". Whole words only, after dropping و / ال / بال and a final ة. */
const LOC = {};
for (const [en, ws] of Object.entries({
  chicken: 'فراخ فرخه دجاج دجاجه تشكن شيكن fera5 frakh ferakh fra5 frakh ferakh fira5',
  meat: 'لحم لحمه لحوم la7ma lahma la7m la7ma', beef: 'بقري ستيك ba2ary ba2ari bakary', rice: 'رز ارز ro2z roz rozz',
  noodles: 'نودلز نودل مكرونه اندومي شعريه makarona', dumplings: 'دامبلنج دامبلينج دمبلنج جيوزا',
  spicy: 'حار حاره حراق حراقه سبايسي شطه 7ar 7arr 7ara 7arra 7arah harra 7aara shatta spaisy', sweet: 'حلو حلوه مسكر 7elw 7elwa helw',
  sour: 'حامض لاذع 7ame2', crispy: 'مقرمش مقرمشه كرسبي كريسبي مقلي me2rmesh me2rmesha mo2rmesh me2ramesh', light: 'خفيف خفيفه دايت صحي 5afif 5afifa 5afeef khafif khafifa 5fef',
  protein: 'بروتين جيم تضخيم', cheap: 'رخيص رخيصه اقتصادي ra5is ra5isa rkhees re5is', cheapest: 'ارخص ar5as',
  hungry: 'جعان جعانه جوعان مشبع مشبعه ga3an ge3an ga3ana', kids: 'اطفال عيال طفل ولادي للاطفال atfal 3eyal 3yal',
  popular: 'مشهور اشهر ترشح ترشيح رشحلي الافضل احسن mashhor mashhoor', new: 'جديد gedid', snack: 'سناك تسالي مقبلات',
  sesame: 'سمسم semsem', egg: 'بيض beid bayd', soy: 'صويا', gluten: 'جلوتين جلوتن قمح', peanuts: 'سوداني مكسرات sodany sudani',
  allergic: 'حساسيه 7asaseya hasasya 7asasia', not: 'مش مو ليس mesh msh mish', without: 'بدون بلاش غير bedon bdon bedoon',
  vegetarian: 'نباتي', under: 'تحت', and: 'و',
})) for (const w of ws.split(' ')) LOC[w] = en;
const PHRASE = [[/من غير|مش عايز|مش عاوز|men gh?eer|mn gh?er|men 8eer|mn 8er/g, ' without '], [/فول سوداني/g, ' peanuts '], [/لحم[هة]? بقري/g, ' beef '],
  [/اقل من|ارخص من/g, ' under '], [/اكتر (حاجه )?طلب/g, ' popular '], [/،/g, ','], [/؟/g, '?'], [/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)]];
const arab = w => {
  if (LOC[w]) return LOC[w];
  if (!/[\u0600-\u06ff]/.test(w)) return null;
  const n = w.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ـ/g, ''), a = n.replace(/^و(?=..)/, ''), b = a.replace(/^(?:بال|فال|وال|ال|لل)(?=..)/, '');
  for (const x of [n, a, b, b.replace(/^[بل](?=...)/, '')]) for (const y of [x, x.replace(/(?:ه|ات|ين)$/, '')]) if (LOC[y]) return LOC[y];
  return null;
};
/* one typo in a longer word is read as the word ("chiken", "noodels", "peanutz") */
const VOCAB = ['chicken', 'noodles', 'noodle', 'dumplings', 'dumpling', 'spicy', 'crispy', 'crunchy', 'protein', 'peanuts', 'peanut', 'sesame', 'gluten', 'cheapest', 'filling',
  'popular', 'healthy', 'allergic', 'without', 'vegetarian', 'recommend', 'pineapple', 'mushrooms'];
const fix = w => w.length < 5 || VOCAB.includes(w) ? w : VOCAB.find(v => Math.abs(v.length - w.length) <= 1 && near(w, v)) || w;

const ALW = {peanuts: /\bpea?nuts?\b|\bnuts?\b/, gluten: /\bgluten\b|\bwheat\b|\bceliac\b|\bcoeliac\b/, egg: /\beggs?\b/, sesame: /\bsesame\b/, soy: /\bsoy[a]?\b/};
/* a clause that says "without": no, free, allergic, can't eat... */
const NEG = /\bno\b|\bnot\b|\bwithout\b|\bfree\b|allerg|intoleran|can'?t|cannot|\bavoid|\bhate\b|\bexcept\b|\bdon'?t (want|like|eat)\b/;
const WANT = [
  ['chicken', /\bchick(en|in)s?\b|\bpoultry\b/],
  ['beef', /\bbeef\b|\bsteak\b|\bred meat\b/],
  ['meat', /\bmeat\b/],
  ['noodles', /\bnoodles?\b|\bpasta\b|\bramen\b/],
  ['rice', /\brice\b/],
  ['dumplings', /\bdumplings?\b|\bpotstickers?\b|\bgyoza\b/],
  ['hot', /\b(very|extra|really|super|so) (spicy|hot)\b|\bspiciest\b|\bhottest\b|\bfiery\b/],
  ['medium', /\bmedium\b|\b(a (little|bit)|slightly|mildly|bit) spicy\b/],
  ['spicy', /\bspic[ey]\b|\bhot\b|\bchil+i(es)?\b|\bkick\b/],
  ['sweet', /\bsweet\b/],
  ['sour', /\bsour\b|\btangy\b/],
  ['crispy', /\bcrisp(y)?\b|\bcrunchy\b|\bfried\b/],
  ['light', /\blight(er)?\b|\blow.?cal(orie)?s?\b|\bhealthy\b|\bdiet\b/],
  ['filling', /\bfilling\b|\bhungry\b|\bstarving\b|\bhearty\b|\bbig\b|\blarge\b|\bcomfort\b|\bmost food\b/],
  ['protein', /\bprotein\b|\bgym\b|\bbulk(ing)?\b|\bmuscle\b/],
  ['cheap', /\bcheap(er)?\b|\bbudget\b|\baffordable\b|\binexpensive\b/],
  ['kids', /\bkids?\b|\bchild(ren)?\b|\btoddlers?\b|\bmy (son|daughter)\b/],
  ['pick', /\bpopular\b|\bbest\b|\bfavou?rites?\b|\brecommend\w*\b|\bsignature\b|\bchef'?s?\b|\bmust.?try\b|\bgood\b|\bspecial(ity|ty)?\b/],
  ['new', /\bnew\b|\blatest\b/],
  ['snack', /\bsnacks?\b|\bstarters?\b|\bappeti[sz]ers?\b|\bsides?\b|\bshar(e|ing)\b|\bsmall\b/],
  ['veg', /\bvegetarian\b|\bvegan\b|\bveggie\b|\bmeatless\b|\bplant.?based\b/],
  ['pineapple', /\bpineapples?\b/],
  ['mushroom', /\bmushrooms?\b|\bwood ear\b/],
  ['onion', /\bonions?\b|\bscallions?\b/],
  ['garlic', /\bgarlic\b/],
  ['ginger', /\bginger\b/],
  ['peppers', /\bpeppers?\b|\bcapsicum\b/],
];
const MILD = /\bmild\b|not (too |very |that |so )?(spicy|hot)\b|\bno spic[ey]\b|\bnot hot\b|\bno heat\b/;
/* a price: "under 250", "less than 200 EGP", "250 or less", "budget 300", "around 200" */
const PRICE = /(?:under|below|less than|cheaper than|max(?:imum)?|up to|within|budget(?: of| is)?|no more than|<|around|about)\s*(\d{2,4})|(\d{2,4})\s*(?:egp|le|pounds?|gneh)?\s*(?:or less|max|tops|or under)/;
export const LABEL = {chicken: 'Chicken', beef: 'Beef', meat: 'Meat', noodles: 'Noodles', rice: 'Rice', dumplings: 'Dumplings', spicy: 'Spicy', mild: 'Not too spicy',
  sweet: 'Sweet', sour: 'Sour', crispy: 'Crispy', light: 'Lighter', protein: 'High protein', cheap: 'Under 200 EGP', soysauce: 'Soy sauce', hot: 'Extra spicy', medium: 'Medium spicy',
  filling: 'Filling', kids: 'For kids', pick: 'Chef’s pick', new: 'New', snack: 'To share', veg: 'Vegetarian'};

/* what a dish is, from what the menu already says about it */
const facts = d => {
  const t = (d.hook + ' ' + d.desc).toLowerCase(), m = d.meat.toLowerCase();
  return {
    chicken: m.includes('chicken') || (d.opts || []).some(o => o.k === 'chicken'),
    beef: m.includes('beef'), meat: m.includes('beef') || (d.opts || []).some(o => o.k === 'meat'),
    noodles: !d.opts && /noodle/.test(t), rice: (d.opts || []).some(o => o.k === 'rice'), dumplings: /dumpling/.test(t),
    spicy: d.spice >= 2, hot: d.spice >= 3, medium: d.spice === 1 || d.spice === 2, mild: d.spice <= 1, sweet: /sweet/.test(t), sour: /sour|tangy/.test(t),
    crispy: /crisp|crunch|pan-fried/.test(t), light: d.n[0] <= 700, filling: d.n[0] >= 850, protein: d.n[1] >= 50, cheap: d.price < 200, soysauce: d.al.includes('soy'),
    kids: d.spice === 0 && !d.al.includes('peanuts'), pick: !!d.rec, new: !!d.isNew, snack: /dumpling/.test(t), veg: false,
    pineapple: /pineapple/.test(t), mushroom: /mushroom|wood ear/.test(t), onion: /onion|scallion/.test(t), garlic: /garlic/.test(t), ginger: /ginger/.test(t), peppers: /pepper/.test(t),
  };
};
/* the order that answers the question: "spicy" spiciest first, "protein" most first, "cheap" cheapest first */
const ORDER = {hot: ['spiciest first', d => -d.spice], spicy: ['spiciest first', d => -d.spice], mild: ['mildest first', d => d.spice], kids: ['mildest first', d => d.spice],
  protein: ['most protein first', d => -d.n[1]], light: ['lightest first', d => d.n[0]], filling: ['most filling first', d => -d.n[0]], cheap: ['cheapest first', d => d.price]};
/* a dish named outright: "kung pao", "beijing", "lo mein" */
const named = (d, q) => {
  const words = (d.en + ' ' + d.id).toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !['chicken', 'pieces', 'with'].includes(w));
  return words.some(w => q.includes(w)) || q.includes(d.zh);
};

export function read(q) {
  let s = ' ' + q.toLowerCase().replace(/[’']/g, "'") + ' ';
  for (const [r, t] of PHRASE) s = s.replace(r, t);
  s = s.replace(/[^\s,;.!?]+/g, w => arab(w) || fix(w)).replace(/\s+/g, ' ');
  /* "like kung pao": something similar to a dish, not that dish; its name is not read as wants ("similar to beijing beef") */
  const lm = s.match(/\b(?:similar to|same as|instead of|other than|alternative to|(?:something|anything|dishes?|one|food) like|^\s*like)\s([^,;.!?]+?)(?=\s*(?:[,;.!?]|\bbut\b|$))/);
  const like = lm ? lm[1] : '';
  if (lm) s = s.replace(lm[0], ' ');
  const want = new Set(), no = new Set(), avoid = new Set();
  let pos = '', any = false, max = 0, sort = '';
  const pm = s.match(PRICE);
  if (pm) { const n = +(pm[1] || pm[2]); max = /around|about/.test(pm[0]) ? n + 30 : n }
  if (/\bcheapest\b|\blowest price\b|\bleast expensive\b/.test(s)) sort = 'cheap';
  /* clause by clause, so "soy sauce, gluten free" wants soy and avoids gluten */
  for (const cl of s.split(/[,;.!?]|\bbut\b|\band\b(?=\s*(?:no|not|without|i'?m|i am|allerg|can'?t))/)) {
    const neg = NEG.test(cl), alg = Object.values(ALW).some(r => r.test(cl)), mild = MILD.test(cl);
    for (const [k, r] of Object.entries(ALW)) if (r.test(cl)) neg ? no.add(k) : k === 'soy' && want.add('soysauce');
    if (mild) want.add('mild');
    /* "no beef" says without about something that is not an allergen: beef is then avoided, not wanted.
       "chicken without peanuts" still wants chicken. */
    const off = neg && !alg && !mild;
    for (const [k, r] of WANT) if (r.test(cl) && !(['spicy', 'hot', 'medium'].includes(k) && mild)) (off ? avoid : want).add(k);
    if (!off) { pos += cl + ' '; if (/\bor\b/.test(cl)) any = true }
  }
  if (want.has('beef')) want.delete('meat');
  if (want.has('hot') || want.has('medium')) want.delete('spicy');
  if (max) want.delete('cheap');
  return {want: [...want], no: [...no], avoid: [...avoid], any, pos, max, sort, like};
}

/* the dishes for a query: hits (best first), the near misses an allergy took out, the closest dishes when nothing has
   everything asked for, and whether anything was understood at all */
export function find(D, q, drop = new Set()) {
  const p = read(q);
  p.want = p.want.filter(w => !drop.has(w)); p.no = p.no.filter(a => !drop.has('no-' + a)); p.avoid = p.avoid.filter(w => !drop.has('x-' + w));
  const like = p.like ? D.find(d => named(d, ' ' + p.like + ' ')) : null;
  const hard = d => !p.avoid.some(w => facts(d)[w]) && !(p.max && d.price > p.max) && d !== like;
  const meets = d => { const f = facts(d); return p.want.filter(w => f[w]).length };
  /* "meat or soy sauce" is either; "spicy chicken" is both */
  const fits = d => hard(d) && (!p.want.length || (p.any ? meets(d) > 0 : meets(d) === p.want.length));
  const byName = like ? [] : D.filter(d => named(d, p.pos));
  let pool = byName.length && !p.want.length && !p.max ? byName.filter(hard) : D.filter(fits);
  /* nothing understood and nothing named: try the words against the descriptions before giving up */
  const understood = p.want.length + p.no.length + p.avoid.length + byName.length + (p.max ? 1 : 0) + (p.sort ? 1 : 0) + (like ? 1 : 0) > 0;
  if (!understood) {
    const words = q.toLowerCase().split(/\W+/).filter(w => w.length > 2);
    pool = words.length ? D.filter(d => words.some(w => (d.en + ' ' + d.hook + ' ' + d.desc).toLowerCase().includes(w))) : D;
  }
  /* best first: closest to the named dish, or by what was asked ("spicy": spiciest first) */
  let order = '';
  if (like) {
    const lf = facts(like), K = ['chicken', 'beef', 'noodles', 'rice', 'spicy', 'mild', 'sweet', 'sour', 'crispy', 'filling'];
    const sim = d => { const f = facts(d); return K.filter(k => f[k] === lf[k]).length + (f.spicy === lf.spicy ? 3 : 0) };/* heat matters most */
    pool = pool.map((d, i) => [d, sim(d) * 10 - i]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  } else {
    const k = p.sort || p.want.find(w => ORDER[w]);
    if (k) { order = ORDER[k][0]; pool = pool.slice().sort((a, b) => ORDER[k][1](a) - ORDER[k][1](b)) }
  }
  const hits = pool.filter(d => !p.no.some(a => d.al.includes(a))), out = pool.filter(d => !hits.includes(d));
  /* nothing has all of it: the dishes that have the most of it, so a search almost never ends empty */
  let near = [];
  if (!hits.length && !out.length && p.want.length > 1 && !p.any) {
    const c = D.filter(d => hard(d) && !p.no.some(a => d.al.includes(a))), best = Math.max(0, ...c.map(meets));
    if (best) near = c.filter(d => meets(d) === best);
  }
  return {p, hits, out, near, understood, order, like};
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

/* HERE the width eases instead of springing. The original springs it with a slight overshoot; beside the site's other
   controls that read as a bounce, and everything else here moves on one gentle curve (--out, cubic-bezier(.22,1,.36,1)):
   fast to leave, long soft arrival, nothing past the mark. It still continues from wherever it is, so an open that is
   interrupted closes from where it got to. */
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const bezier = (x1, y1, x2, y2) => {
  const f = (t, a, b) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return x => { let lo = 0, hi = 1, t = x; for (let i = 0; i < 24; i++) { const v = f(t, x1, x2); if (Math.abs(v - x) < 1e-4) break; v < x ? lo = t : hi = t; t = (lo + hi) / 2 } return f(t, y1, y2) };
};
const OUT = bezier(.22, 1, .36, 1);
function glide(set) {
  let cur = 0, from = 0, target = 0, t0 = 0, dur = 1, raf = 0;
  const tick = t => {
    if (!t0) t0 = t;
    const k = Math.min(1, (t - t0) / dur);
    cur = from + (target - from) * OUT(k); set(cur);
    raf = k < 1 ? requestAnimationFrame(tick) : 0;
  };
  return {
    to(v, instant, ms = 640) { cancelAnimationFrame(raf); raf = 0; if (instant) { cur = target = v; set(v); return } from = cur; target = v; dur = ms; t0 = 0; raf = requestAnimationFrame(tick) },
    jump(v) { cancelAnimationFrame(raf); raf = 0; cur = target = v; set(v) },
    get value() { return cur },
  };
}

/* the closed object: a circle, so the width IS the height. Here it matches the bar's own round buttons, 40 beside the
   theme switch on wide screens and 44 beside the chopsticks on a phone. */
const SHUT = () => matchMedia('(max-width:620px)').matches ? 44 : 40;
/* the lens. Every round icon button sits between 0.44 and 0.50 of its button; 20 on 40-44 is in with them. The svg is an
   18-unit viewBox, so stroke 1.5 is 0.0833 of the glyph, the same weight as a 2-on-24 icon. */

const MAG = '<svg class="sek-lens" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.6" cy="7.6" r="5.4"/><path d="M11.6 11.6 L15.4 15.4"/></svg>';
const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg>';
const TRY = ['Spicy, no peanuts', 'Something filling', 'Under 250, not spicy', 'I can’t eat egg', 'High protein'];

/* ── suggestions while typing ───────────────────────────────────────────────────────────────────────────────────────
   Nobody should have to guess the right word. Whatever is being typed (the last clause, or its last word) is matched
   against the words the reader knows and the dish names, by start of word and, for longer words, one typo either way
   ("chiken", "noodels"). The best guess also drives the results, so half a word already shows dishes. */
const WORDS = ['Chicken', 'Beef', 'Meat', 'Noodles', 'Rice', 'Dumplings', 'Spicy', 'Not too spicy', 'Sweet', 'Sour', 'Crispy', 'High protein', 'Lighter', 'Cheap', 'Cheapest', 'Filling', 'Chef’s pick', 'For kids', 'Something to share', 'Extra spicy', 'Under 250 EGP',
  'No peanuts', 'No egg', 'No sesame', 'No soy', 'Gluten free', 'Peanut allergy'];
/* one edit apart: a letter missing, extra, changed or two swapped */
const near = (a, b) => {
  if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const r = (x, y) => a.slice(x) === b.slice(y);
  return r(i + 1, i + 1) || r(i + 1, i) || r(i, i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && r(i + 2, i + 2));
};
export function suggest(D, q) {
  const m = q.match(/^(.*?)([^,;.!?]*)$/), head = m[1], clause = m[2].replace(/^\s+/, ''), lead = m[2].slice(0, m[2].length - clause.length);
  const cl = clause.toLowerCase(), wm = clause.match(/^(.*?)(\S*)$/), word = wm[2].toLowerCase();
  if (!cl) return [];
  const terms = WORDS.map(t => ({t, kind: 'w'})).concat(D.map(d => ({t: d.en.replace(/,.*$/, ''), kind: 'd', d})));
  const mid = x => (wm[1] || head) && x.kind === 'w' ? x.t.toLowerCase() : x.t, seen = new Set();
  const out = [];
  for (const x of terms) {
    const tl = x.t.toLowerCase(); let score = 0, ins = null, hl = 0;
    if (tl === cl) continue;
    if (seen.has(tl)) continue;
    const neg = /^(no |not |gluten free|peanut allergy)/.test(tl);
    if (tl.startsWith(cl)) { score = 3; ins = head + lead + (head ? mid(x) : x.t); hl = cl.length }
    else if (neg) continue;
    else if (word && word.length < cl.length && tl.startsWith(word) && !cl.endsWith(tl)) { score = 2; ins = head + lead + wm[1] + mid(x); hl = word.length }
    else if (word.length >= 3 && tl.split(' ').some(tw => tw.startsWith(word) && tw !== word)) { score = 1.5; ins = head + lead + (tl.startsWith(word) ? wm[1] + mid(x) : x.t); hl = 0 }
    else if (word.length >= 4 && tl.split(' ').some(tw => near(word, tw.slice(0, word.length)) || near(word, tw))) { score = 1; ins = head + lead + wm[1] + mid(x); hl = 0 }
    if (score) seen.add(tl);
    if (score) out.push({...x, score: score + (x.kind === 'w' ? .1 : 0), ins, hl});
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 5);
}

export function mountSearch({D, ALG, SPICE, B, egp, esc, addItem, defOpt, openDish, whatsapp, still}) {
  const bar = document.querySelector('header .bar'), anchor = document.getElementById('themeBtn');
  if (!bar || !anchor) return;
  const head = bar.closest('header'), phone = () => matchMedia('(max-width:620px)').matches;

  const sek = document.createElement('div');
  sek.className = 'sek';
  sek.innerHTML = '<div class="sek-skin">' + MAG + '<input class="sek-field" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" ' +
    'placeholder="Search, or ask: spicy, no peanuts" aria-label="Search the menu" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sres" tabindex="-1">' +
    '<button class="sek-clear" type="button" aria-label="Clear search" tabindex="-1">' + X + '</button>' +
    '<button class="sek-hit" type="button" aria-label="Search the menu" aria-expanded="false" aria-controls="sres"></button></div>';
  anchor.before(sek);
  const skin = sek.querySelector('.sek-skin'), field = sek.querySelector('.sek-field'), hit = sek.querySelector('.sek-hit'), clear = sek.querySelector('.sek-clear');

  const scrim = document.createElement('div'); scrim.className = 'sres-scrim'; scrim.hidden = true;
  const pane = document.createElement('section'); pane.className = 'sres'; pane.id = 'sres'; pane.hidden = true; pane.setAttribute('aria-label', 'Search results'); pane.setAttribute('data-lenis-prevent', '');
  pane.innerHTML = '<div class="sres-in"></div>';
  document.body.append(scrim, pane);
  const inner = pane.firstChild;

  let open = false, span = 300, beat = 0, rest = 0, wipe = 0, tidy = 0, lastKey = '', tags = [], sugs = [];
  /* what is being searched: the words already turned into tags, then whatever is in the field */
  const full = (t = field.value.trim()) => [...tags, t].filter(Boolean).join(', ');

  /* ── the width is the state ──────────────────────────────────────────────────────────────────────────────────────────
     Everything else (the field's fade, the name or links giving way) is derived from how far through it is. */
  const paint = w => {
    const s = SHUT(), p = clamp((w - s) / Math.max(1, span - s), 0, 1);
    sek.style.setProperty('--w', Math.max(s, w).toFixed(2) + 'px');
    sek.style.setProperty('--p', p.toFixed(3));
    /* the placeholder and the caret arrive in the last third, once there is somewhere for them to be */
    sek.style.setProperty('--say', clamp((p - 0.55) / 0.45, 0, 1).toFixed(3));
    head.style.setProperty('--sp', p.toFixed(3));
  };
  const w = glide(paint);
  w.jump(SHUT());

  /* how wide open is: over the links on a wide screen, out to the name's edge on a phone */
  const measure = () => {
    const s = sek.getBoundingClientRect(), b = bar.getBoundingClientRect(), brand = bar.querySelector('.brand').getBoundingClientRect();
    span = phone() ? Math.round(s.right - Math.max(b.left + 10, brand.left)) : Math.min(340, Math.round(s.right - b.left - 300));
    span = Math.max(SHUT() + 120, span);
  };

  /* ── opening ─────────────────────────────────────────────────────────────────────────────────────────────────────────
     Press in a little (to 96%, like every button here), then expand, then focus. 90ms is long enough to be felt as the object yielding and short enough that nobody
     waits for it. Focus lands with the expansion rather than at the end of it, so the caret is already there when the
     field arrives. (The original keeps a phone's keyboard down because it is a demo block on a wall; this one is a real
     search, so the keyboard comes up.) */
  const start = () => {
    if (open) return;
    /* reopened while still closing: start from an empty field, and drop any close fade still holding the panels */
    clearTimeout(wipe); clearTimeout(tidy); field.value = ''; scrim.getAnimations().forEach(a => a.cancel()); pane.getAnimations().forEach(a => a.cancel());
    sek.dataset.press = 'true';
    clearTimeout(beat);
    /* focus inside the tap itself, so a phone raises its keyboard; the field is see-through until --say lets it show */
    field.tabIndex = 0; field.focus({preventScroll: true});
    beat = setTimeout(() => { delete sek.dataset.press; show() }, still ? 0 : 90);
  };
  const show = () => {
    open = true; measure();
    sek.dataset.open = 'true'; head.classList.add('seeking', 'sk-up'); hit.setAttribute('aria-expanded', 'true');
    w.to(span, still);
    place(); render(true);
    scrim.hidden = false; pane.hidden = false;
    if (!still) {
      /* the blur itself grows (not just its opacity), so the page goes soft gradually rather than switching */
      scrim.animate([{opacity: 0, backdropFilter: 'blur(0px) saturate(1)', WebkitBackdropFilter: 'blur(0px) saturate(1)'}, {opacity: 1}], {duration: 600, easing: 'cubic-bezier(.33,0,.2,1)'});
      pane.animate([{opacity: 0, transform: 'translateY(-10px) scale(.98)'}, {opacity: 1, transform: 'none'}], {duration: 480, delay: 70, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards'});
    }
  };
  /* Away with nothing typed and it goes back. Away with something typed it stays open only while you are still inside it;
     Escape, the clear button and a tap on the blurred page always close. */
  const hide = (refocus) => {
    if (!open) return;
    open = false; delete sek.dataset.open; head.classList.remove('seeking'); hit.setAttribute('aria-expanded', 'false');
    /* the words stay in the field and fade with it (--say), and are cleared once it is shut */
    tags = []; lastKey = ''; field.tabIndex = -1;
    if (document.activeElement === field) field.blur();
    w.to(SHUT(), still, 600);
    clearTimeout(wipe); wipe = setTimeout(() => { if (!open) field.value = '' }, still ? 0 : 620);
    const done = () => { scrim.hidden = true; pane.hidden = true };
    if (still) { done(); head.classList.remove('sk-up') }
    else {
      /* the same curve as opening, a little quicker: the panel lifts back toward the field as the blur clears */
      /* the blur thins out on an even ease-in-out over 0.62 s, as slowly as the field closes; the bar stays above it
         (sk-up) until it is gone, so the bag and the links are never caught under the blur on the way out */
      scrim.animate([{opacity: 1}, {opacity: 0, backdropFilter: 'blur(0px) saturate(1)', WebkitBackdropFilter: 'blur(0px) saturate(1)'}], {duration: 700, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards'})
        .onfinish = e => { e.target.cancel(); if (!open) { scrim.hidden = true; head.classList.remove('sk-up') } };
      /* if a busy page holds the last frames back, the cleanup still happens */
      clearTimeout(tidy); tidy = setTimeout(() => { if (!open) { scrim.getAnimations().forEach(x => x.cancel()); scrim.hidden = true; pane.hidden = true; head.classList.remove('sk-up') } }, 1300);
      pane.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: 'translateY(-10px) scale(.98)'}], {duration: 400, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards'}).onfinish = e => { e.target.cancel(); if (!open) pane.hidden = true };
    }
    if (refocus) hit.focus({preventScroll: true});
  };

  hit.addEventListener('click', start);
  clear.addEventListener('click', () => { if (field.value || tags.length) { field.value = ''; tags = []; render(); field.focus() } else hide(true) });
  scrim.addEventListener('click', () => hide());
  /* the blurred page does not scroll underneath */
  scrim.addEventListener('wheel', e => e.preventDefault(), {passive: false});
  scrim.addEventListener('touchmove', e => e.preventDefault(), {passive: false});
  /* arrows walk the suggestions. Enter turns what was typed (or the suggestion picked) into a tag and keeps the field,
     so the next word can follow; it never puts the keyboard away. Backspace in an empty field takes the last tag back. */
  let act = -1;
  const mark = i => { const o = [...inner.querySelectorAll('.sres-sug')]; const n = o.length + 1; act = o.length ? ((i + 1) % n + n) % n - 1 : -1;
    o.forEach((x, j) => x.classList.toggle('on', j === act)); act >= 0 ? field.setAttribute('aria-activedescendant', o[act].id) : field.removeAttribute('aria-activedescendant') };
  field.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); hide(true) }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mark(act + (e.key === 'ArrowDown' ? 1 : -1)) }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const o = inner.querySelectorAll('.sres-sug')[act], t = field.value.trim();
      /* half a word or a typo becomes the word it was heading for; a whole sentence stays as it was written */
      if (o) commit(o.dataset.ins); else if (t) commit(sugs.length && !find(D, t).understood ? sugs[0].ins : t);
    }
    else if (e.key === 'Backspace' && !field.value && tags.length) { e.preventDefault(); tags.pop(); render() }
  });
  document.addEventListener('keydown', e => {
    if (!open) return;
    if (e.key === 'Escape') hide(true);
    /* nothing under the blur moves: with the field not focused, space, arrows and page keys go back to the field */
    else if ((e.target === document.body || e.target === document.documentElement) && [' ', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) { e.preventDefault(); field.focus({preventScroll: true}) }
  });
  document.addEventListener('focusin', e => { if (open && !field.value.trim() && !tags.length && !sek.contains(e.target) && !pane.contains(e.target)) hide() });

  /* the typed words lift out of the field and settle into a pill above the results: the same words, now held */
  function commit(text) {
    const parts = text.split(/[,;]/).map(x => x.trim()).filter(x => x && !tags.some(t => t.toLowerCase() === x.toLowerCase())).map(x => x[0].toUpperCase() + x.slice(1));
    const from = field.getBoundingClientRect();
    field.value = ''; act = -1;
    if (!parts.length) { render(); return }
    const n0 = tags.length; tags.push(...parts); render();
    field.focus({preventScroll: true});
    if (still) return;
    const els = [...inner.querySelectorAll('.sres-tag')].slice(n0);
    els.forEach((el, i) => {
      const to = el.getBoundingClientRect(), cs = getComputedStyle(el), k = 15 / parseFloat(cs.fontSize), pad = parseFloat(cs.paddingLeft);
      const g = el.cloneNode(true); g.classList.add('ghost'); g.removeAttribute('id');
      Object.assign(g.style, {position: 'fixed', left: '0', top: '0', margin: '0', zIndex: 70, pointerEvents: 'none', transformOrigin: '0 0', width: to.width + 'px'});
      document.body.append(g);
      el.style.visibility = 'hidden';
      const x0 = from.left - pad * k, y0 = from.top + from.height / 2 - to.height * k / 2;
      g.animate([
        {transform: `translate(${x0}px,${y0}px) scale(${k})`, backgroundColor: 'transparent', color: getComputedStyle(field).color},
        {transform: `translate(${to.left}px,${to.top}px) scale(1)`, backgroundColor: cs.backgroundColor, color: cs.color}],
        {duration: 520, delay: i * 50, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards'}).onfinish = () => { el.style.visibility = ''; g.remove() };
    });
  }
  /* Only a change of WIDTH re-measures. A phone's keyboard coming up or going away resizes the window too (height only),
     and answering that used to snap the field open, or shut mid-close, so on phones it seemed to just vanish. */
  let lastW = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === lastW) { if (open) place(); return }
    lastW = innerWidth;
    if (open) { measure(); w.to(span, true); place() } else w.jump(SHUT());
  });

  /* the lens acknowledges typing without performing it — one short beat per burst, not one per character */
  field.addEventListener('input', () => {
    sek.dataset.busy = 'true'; clearTimeout(rest); rest = setTimeout(() => delete sek.dataset.busy, 340);
    render();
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
  const pill = (t, i) => '<button class="sres-tag" type="button" data-i="' + i + '" data-k="' + esc(t.toLowerCase()) + '" aria-label="Remove ' + esc(t) + '">' + esc(t) + X + '</button>';
  const why = (d, p) => { const a = p.no.filter(x => d.al.includes(x)).map(x => ALG[x].replace(' (gluten)', '').toLowerCase()); return esc(d.en) + ' is left out: it has ' + a.join(' and ') + '.' };

  /* nothing found: an empty bowl with its chopsticks laid across, in the flat warm greys of the other drawings.
     Now and then the chopsticks pinch together twice, as if reaching for something that is not there. */
  const BOWL = '<svg class="sres-bowl" viewBox="0 0 160 112" aria-hidden="true"><ellipse class="s0" cx="80" cy="100" rx="50" ry="7"/><g class="rk">' +
    '<path class="s1" d="M24 50h112c0 26-22 46-56 46S24 76 24 50z"/><path class="s2" d="M64 94h32l-3 6H67z"/><ellipse class="s3" cx="80" cy="50" rx="56" ry="13"/>' +
    '<ellipse class="s4" cx="80" cy="51" rx="48" ry="9.5"/><path class="s5" d="M58 87c8 3 30 3 42 0" fill="none"/></g>' +
    '<g class="ck"><path class="s6 c2" d="M18 40 L144 46"/><path class="s6 c1" d="M22 31 L146 36"/></g></svg>';
  const tryRow = () => '<div class="sres-try"><span>Try</span><div>' + TRY.map(t => '<button type="button" data-q="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div></div>';
  const lit = (t, n) => n ? '<b>' + esc(t.slice(0, n)) + '</b>' + esc(t.slice(n)) : esc(t);
  const MINI = '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.6" cy="7.6" r="5.4"/><path d="M11.6 11.6 L15.4 15.4"/></svg>';

  function render(first) {
    const typed = field.value.trim(), q = full(typed), key = q + '|' + field.value;
    if (!first && key === lastKey) return; lastKey = key; act = -1; field.removeAttribute('aria-activedescendant');
    const tag = el => el.dataset.id || (el.dataset.k ? 'k:' + el.dataset.k : '');
    const before = new Set([...inner.querySelectorAll('.sres-card,.sres-tag')].map(tag));
    let html = tags.length ? '<div class="sres-tags">' + tags.map(pill).join('') + '</div>' : '';
    sugs = [];
    if (!q) html = tryRow();
    else {
      sugs = typed ? suggest(D, field.value) : [];
      let r = find(D, q), guess = '';
      /* half a word, or a typo: show what the best suggestion finds instead of "nothing" */
      if (sugs.length && (!r.understood || !r.hits.length || (sugs[0].kind === 'w' && sugs[0].score >= 3))) { const g = find(D, full(sugs[0].ins)); if (g.hits.length) { r = g; guess = sugs[0].ins } }
      const {p} = r;
      if (sugs.length) html += '<div class="sres-sugs" role="listbox" aria-label="Suggestions">' + sugs.map((x, i) => {
        const n = find(D, full(x.ins)).hits.length;
        return '<button class="sres-sug" type="button" role="option" id="sug-' + i + '" data-ins="' + esc(x.ins) + '">' +
          (x.kind === 'd' ? '<img src="' + B + 'thumbs/' + x.d.id + '.jpg" alt="">' : '<span class="ic">' + MINI + '</span>') +
          '<span class="t">' + lit(x.t, x.hl) + '</span><span class="m">' + (x.kind === 'd' ? egp(x.d.price) : n ? n + (n === 1 ? ' dish' : ' dishes') : '') + '</span></button>' }).join('') + '</div>';
      if (r.hits.length) html += '<p class="sres-n" aria-live="polite">' + (guess ? 'Showing ' + esc(guess.toLowerCase()) + ' · ' : '') + (r.like ? 'Like ' + esc(r.like.en.replace(/,.*$/, '')) + ' · ' : '') + (r.hits.length === D.length ? 'All ' + D.length + ' dishes' : r.hits.length + (r.hits.length === 1 ? ' dish' : ' dishes')) + (r.order && r.hits.length > 1 ? ', ' + r.order : '') + '</p><div class="sres-cards">' + r.hits.map(card).join('') + '</div>';
      /* nothing has everything asked for: the closest dishes, said plainly */
      else if (r.near.length) html += '<p class="sres-n" aria-live="polite">No dish has all of that. ' + (r.near.length === 1 ? 'This one comes closest.' : 'These come closest.') + '</p><div class="sres-cards">' + r.near.map(card).join('') + '</div>';
      /* a few near misses are named one by one; many are one line, so the reason is never a wall of text */
      if (r.out.length && r.out.length <= 2) html += r.out.map(d => '<p class="sres-out"><img src="' + sm(d.id) + '" alt="">' + why(d, p) + '</p>').join('');
      else if (r.out.length && r.hits.length) html += '<p class="sres-out">' + r.out.length + ' more ' + (r.out.length === 1 ? 'dish is' : 'dishes are') + ' left out for ' + p.no.map(a => ALG[a].toLowerCase()).join(' and ') + '.</p>';
      if (!r.hits.length && !r.near.length && !sugs.length) {
        const gl = p.no.includes('gluten') && D.every(d => d.al.includes('gluten')), vg = p.want.includes('veg');
        const msg = 'Hi Bao Dao! I’m looking for something: ' + q;
        html += '<div class="sres-none" aria-live="polite">' + BOWL + '<h3>' + (gl ? 'No gluten-free dishes yet' : vg ? 'No vegetarian dishes yet' : r.understood ? 'Nothing matches all of that' : 'Not on our menu yet') + '</h3><p>' +
          (gl ? 'Every dish on the menu has wheat today, most of it in the soy sauce. We’d rather tell you than guess.' : vg ? 'Every dish has chicken or beef today. Ask the kitchen, they might make one for you.' : r.understood ? 'Remove a tag above, or ask the kitchen. They can often adjust a dish.' : 'Ask the kitchen, they might make it for you. Or try one of these.') +
          '</p><a class="sres-btn" href="https://wa.me/' + whatsapp + '?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener">Ask the kitchen on WhatsApp</a>' +
          (r.understood || tags.length ? '' : tryRow()) + '</div>';
      }
    }
    field.setAttribute('aria-expanded', String(sugs.length > 0));
    /* once something is held, the field asks for the next word */
    field.placeholder = tags.length ? 'Add another word' : 'Search, or ask: spicy, no peanuts';
    const h0 = pane.hidden ? 0 : inner.offsetHeight;
    inner.innerHTML = html;
    /* nothing jumps: the panel glides to its new height, and only what is new rises in (cards already showing stay put) */
    if (!still && !pane.hidden && h0) {
      const h1 = inner.offsetHeight;
      if (Math.abs(h1 - h0) > 2) pane.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], {duration: 360, easing: 'cubic-bezier(.22,1,.36,1)'});
    }
    if (!still) [...inner.querySelectorAll('.sres-card,.sres-try button,.sres-none,.sres-out')].filter(el => !tag(el) || !before.has(tag(el))).forEach((el, i) =>
      el.animate([{opacity: 0, transform: 'translateY(6px)', filter: 'blur(3px)'}, {opacity: 1, transform: 'none', filter: 'none'}], {duration: 460, delay: Math.min(i, 6) * 35, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards'}));
  }

  pane.addEventListener('click', e => {
    const t = e.target.closest('button,a'); if (!t) return;
    if (t.dataset.q) { commit(t.dataset.q); return }
    if (t.dataset.ins != null) { commit(t.dataset.ins); return }
    if (t.classList.contains('sres-tag')) { removeTag(t); return }
    const c = t.closest('.sres-card');
    if (t.classList.contains('sres-add') && c) {
      addItem(c.dataset.id, defOpt(c.dataset.id), 1);
      t.classList.add('done'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('done'), 1300); return;
    }
    if (t.classList.contains('sres-open') && c) { const id = c.dataset.id; hide(); setTimeout(() => openDish(id, false, null), still ? 0 : 160) }
  });

  /* a removed tag shrinks away in place before the rest close up */
  function removeTag(t) {
    const i = +t.dataset.i; if (!(i >= 0)) return;
    const done = () => { tags.splice(i, 1); render(); field.focus({preventScroll: true}) };
    if (still) return done();
    t.style.pointerEvents = 'none';
    t.animate([{opacity: 1, transform: 'none', filter: 'none'}, {opacity: 0, transform: 'scale(.8)', filter: 'blur(3px)'}], {duration: 180, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards'}).onfinish = done;
  }

  /* fonts and the island settle after load; the shut size follows the breakpoint */
  matchMedia('(max-width:620px)').addEventListener('change', () => { if (!open) w.jump(SHUT()) });
  return {open: start, close: hide};
}
