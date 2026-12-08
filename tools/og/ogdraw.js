// draws the link-preview images (1200x630) with the site's own fonts and plate renders; run inside the dev page
window.__og = async function (send) {
  const src = await (await fetch('/src/main.js?raw')).text();
  const re = /\{id:'([^']+)',en:'([^']+)',zh:'([^']+)',price:(\d+)/g; const D = []; let m;
  while ((m = re.exec(src))) D.push({ id: m[1], en: m[2].replace(/,.*$/, ''), zh: m[3], price: +m[4] });
  const ZHF = '"Zhi Mang Xing"', EN = 'Onest';
  await Promise.all([document.fonts.load('100px ' + ZHF, '饱到' + D.map(d => d.zh).join('')),
    ...[400, 500, 600].map(w => document.fonts.load(w + ' 40px ' + EN, 'Bao Dao EGP 0123456789'))]);
  const img = u => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = u });
  const logo = await img('/logo.png');
  const W = 1200, H = 630, BG = '#f8f6f3', CARD = '#f0ebe8', INK = '#1d1d1f', INK2 = '#433f3e', MUTE = '#706a68', RED = '#d0101e';
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r) };
  function base() {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    c.fillStyle = BG; c.fillRect(0, 0, W, H); c.imageSmoothingQuality = 'high'; return [cv, c];
  }
  // the right-hand panel: the card colour, a faint brush character behind, the plate on top with a soft floor shadow
  async function panel(c, id, ch) {
    const X = 616, Y = 40, PW = 544, PH = 550;
    rr(c, X, Y, PW, PH, 44); c.fillStyle = CARD; c.fill();
    const p = await img('/cards/' + id + '.webp');
    const k = p.width / 760, sx = 0, sy = 150 * k, sw = 760 * k, sh = 490 * k, w = 500, h = sh * w / sw;
    c.drawImage(p, sx, sy, sw, sh, X + PW / 2 - w / 2, Y + PH / 2 - h / 2 + 10, w, h);
  }
  function brand(c, x, y, s) {
    c.drawImage(logo, x, y, s, s);
    c.textBaseline = 'middle'; c.textAlign = 'left';
    c.font = '600 ' + Math.round(s * .36) + 'px ' + EN; c.letterSpacing = '-0.02em'; c.fillStyle = INK;
    const t = 'Bao Dao'; c.fillText(t, x + s + 18, y + s / 2 + 1);
    const tw = c.measureText(t).width; c.letterSpacing = '0px';
    c.font = Math.round(s * .4) + 'px ' + ZHF; c.fillStyle = RED; c.fillText('饱到', x + s + 18 + tw + 12, y + s / 2 + 3);
  }
  function lines(c, text, max) {
    const ws = text.split(' '); let best = [text];
    if (c.measureText(text).width > max) {
      let b = null; for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' '), z = ws.slice(i).join(' ');
        if (ws[i - 1] === '&' || ws[i] === '&') continue; const k = Math.max(c.measureText(a).width, c.measureText(z).width); if (!b || k < b[0]) b = [k, [a, z]] }
      best = b[1] }
    return best;
  }
  async function jpg(cv) { return cv.toDataURL('image/jpeg', .9) }
  const out = {};
  // the site's own card: logo, the brush 饱到, name and line, and the signature plate
  { const [cv, c] = base(); await panel(c, 'yuxiang', '饱');
    c.drawImage(logo, 72, 64, 132, 132);
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = '150px ' + ZHF; c.fillStyle = RED; c.fillText('饱到', 64, 360);
    c.font = '600 64px ' + EN; c.letterSpacing = '-0.035em'; c.fillStyle = INK; c.fillText('Bao Dao', 72, 448);
    c.font = '400 28px ' + EN; c.letterSpacing = '-0.01em'; c.fillStyle = INK2; c.fillText('Wok-fired Chinese plates, delivered hot.', 72, 498);
    c.font = '500 22px ' + EN; c.letterSpacing = '0px'; c.fillStyle = MUTE; c.fillText('Order on WhatsApp', 72, 560);
    out['og.jpg'] = await jpg(cv) }
  for (const d of D) {
    const [cv, c] = base(); await panel(c, d.id, [...d.zh][0]);
    brand(c, 72, 60, 64);
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    let zs = 108; c.font = zs + 'px ' + ZHF; while (c.measureText(d.zh).width > 490 && zs > 56) { zs -= 4; c.font = zs + 'px ' + ZHF } c.fillStyle = RED; c.fillText(d.zh, 66, 262);
    c.font = '600 54px ' + EN; c.letterSpacing = '-0.03em'; c.fillStyle = INK;
    const L = lines(c, d.en, 480); let y = 262 + 84; for (const l of L) { c.fillText(l, 72, y); y += 60 }
    // the price as a small dark pill
    c.letterSpacing = '0px'; c.font = '600 26px ' + EN; const pt = d.price.toLocaleString('en-US'), pw = c.measureText(pt).width;
    c.font = '500 18px ' + EN; const cw = c.measureText(' EGP').width;
    const py = y - 18, bw = pw + cw + 40; rr(c, 72, py, bw, 50, 25); c.fillStyle = INK; c.fill();
    c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.font = '600 26px ' + EN; c.fillText(pt, 92, py + 26);
    c.font = '500 18px ' + EN; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText(' EGP', 92 + pw, py + 27);
    c.textBaseline = 'alphabetic'; c.font = '500 22px ' + EN; c.fillStyle = MUTE; c.fillText('Order on WhatsApp', 72, 566);
    out['og/' + d.id + '.jpg'] = await jpg(cv);
  }
  if (send) for (const [k, v] of Object.entries(out)) await fetch('http://127.0.0.1:4190/' + k, { method: 'POST', body: v });
  return out;
};
