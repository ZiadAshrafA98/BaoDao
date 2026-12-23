/* The delivery form's Area field: free text, with Alexandria districts suggested while typing.
   Anything can still be typed. A place we know is in another city only changes the line under the field; it never blocks. */
const AREAS = `Smouha سموحة|Sidi Gaber سيدي جابر|Sidi Bishr سيدي بشر|Miami ميامي|Mandara المندرة|Montaza المنتزه|Asafra العصافرة|Maamoura المعمورة|Abu Qir أبو قير|Stanley ستانلي|San Stefano سان ستيفانو|Gleem جليم|Roushdy رشدي|Kafr Abdo كفر عبده|Cleopatra كليوباترا|Sporting سبورتنج|Ibrahimia الإبراهيمية|Camp Caesar كامب شيزار|Shatby الشاطبي|Azarita الأزاريطة|Raml Station محطة الرمل|Mansheya المنشية|Bahary بحري|Anfoushi الأنفوشي|Attarin العطارين|Moharam Bek محرم بك|Karmouz كرموز|Louran لوران|Saba Pasha سابا باشا|Zizinia زيزينيا|Fleming فلمنج|Bolkly بولكلي|Bacchus باكوس|Janaklis جناكليس|Moustafa Kamel مصطفى كامل|Victoria فيكتوريا|Awayed العوايد|Wardian الورديان|Max المكس|Dekheila الدخيلة|Agami العجمي|Bitash البيطاش|Hannoville الهانوفيل`
  .split('|').map(s => { const i = s.search(/[\u0600-\u06ff]/); return [s.slice(0, i - 1), s.slice(i)] });
const AWAY = /\b(cairo|giza|maadi|nasr city|heliopolis|zamalek|mohandess?[ei]+n|dokki|sheikh zayed|6th? of october|october city|rehab|tagamoa|new capital|tanta|mansoura|damanhour|port said|suez|ismailia|hurghada)\b|القاهر[ةه]|الجيز[ةه]|المعادي|مدين[ةه] نصر|مصر الجديد[ةه]|الزمالك|المهندسين|الدقي|الشيخ زايد|اكتوبر|أكتوبر|التجمع|طنطا|المنصور[ةه]|دمنهور|بورسعيد|السويس|الاسماعيلي[ةه]/i;
const arabic = s => /[\u0600-\u06ff]/.test(s);
/* Arabic: one spelling for hamza, ta marbuta and the leading al. English: vowels and doubled letters are dropped, because
   everyone spells these differently ("Semoha", "Smouha"; "Glim", "Gleem") */
const words = s => arabic(s) ? s.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').split(/\s+/).map(w => w.replace(/^ال(?=..)/, ''))
  : s.toLowerCase().replace(/^(el|al)[\s-]+/, '').split(/[\s-]+/);
const bones = w => w[0] + w.slice(1).replace(/[aeiouy]/g, '').replace(/(.)\1+/g, '$1');

export function areasFor(q) {
  q = q.trim(); if (!q) return [];
  const ar = arabic(q), typed = words(q).join(' '), k = typed.split(' ').map(bones).join('');
  const out = [];
  for (const a of AREAS) {
    const name = a[ar ? 1 : 0], w = words(name); let score = 0;
    for (let i = 0; i < w.length; i++) {
      if (w.slice(i).join(' ').startsWith(typed)) score = Math.max(score, i ? 2 : 3);
      else if (!ar && k.length >= 3 && w.slice(i).map(bones).join('').startsWith(k)) score = Math.max(score, 1);
    }
    if (score && name.toLowerCase() !== q.toLowerCase()) out.push([score, name]);
  }
  return out.sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => x[1]);
}
export const outside = q => AWAY.test(q);

const LINE = 'We deliver in Alexandria only.';
export const areaHint = '<div class="arh" id="arh"><p id="arl" aria-live="polite">' + LINE + '</p><div class="arc" role="group" aria-label="Alexandria districts"></div></div>';
/* one row under the field: the line, or the suggestions in its place, so nothing below ever moves */
export function wireArea(root) {
  const paint = f => {
    const h = document.getElementById('arh'); if (!h) return;
    const list = f === document.activeElement ? areasFor(f.value) : [], away = outside(f.value), key = list.join('|');
    h.classList.toggle('on', !!list.length); h.classList.toggle('away', away);
    const p = h.firstChild, t = away ? 'Sorry, we deliver in Alexandria only.' : LINE; if (p.textContent !== t) p.textContent = t;
    if (h._k === key) return; h._k = key;
    if (list.length) h.lastChild.replaceChildren(...list.map(n => { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.dir = 'auto'; return b }));
  };
  const field = e => e.target.id === 'ar' && e.target;
  root.addEventListener('input', e => { const f = field(e); if (f) paint(f) });
  root.addEventListener('focusin', e => { const f = field(e); if (f) paint(f) });
  root.addEventListener('focusout', e => { const f = field(e); if (f && !(e.relatedTarget && e.relatedTarget.closest('.arc'))) setTimeout(() => paint(f)) });
  /* the field keeps focus (and a phone keeps its keyboard) while a suggestion is pressed */
  root.addEventListener('pointerdown', e => { if (e.target.closest('.arc button')) e.preventDefault() });
  root.addEventListener('click', e => { const b = e.target.closest('.arc button'); if (!b) return;
    const f = document.getElementById('ar'); f.value = b.textContent; f.dispatchEvent(new Event('input', {bubbles: true})); document.getElementById('st').focus() });
}
