/* Turntable hero (test branch, desktop only).
   A round wooden table seen from its corner, with a glass turntable on it (a brushed metal bearing under its middle,
   napkins and chopsticks around it). Every dish stands on the glass, evenly spaced; picking one turns the glass until
   that dish is at the near left tip. The camera looks along the line from one plate to the next, so the next dish waits
   straight behind the one in front and the one before it has gone off toward you. Nothing fades: plates come and go
   through the edges of the picture. Depth of field: each plate is drawn in its own layer with a blur that grows with its
   distance from the plate in focus, like a lens. */
import * as THREE from 'three';

const TIP = Math.PI;                     // the chosen plate sits at -x of the turntable
const EL = 25 * Math.PI / 180;           // camera height
const inOut = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

function woodTex(kind) {
  const W = 1024, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d');
  const P = kind === 'walnut' ? {base: '#3e2418', lo: [22, 10, 5], hi: [104, 70, 50], k: .6} : {base: '#c9a57a', lo: [140, 98, 58], hi: [238, 214, 178], k: 1};
  g.fillStyle = P.base; g.fillRect(0, 0, W, W);
  let seed = kind === 'walnut' ? 7 : 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const y = rnd() * W, h = 20 + rnd() * 90, col = rnd() < .5 ? P.lo : P.hi;
    g.fillStyle = `rgba(${col},${.04 + rnd() * .06})`; g.fillRect(0, y, W, h) }
  for (let i = 0; i < 520; i++) { const y0 = rnd() * W, a = 2 + rnd() * 6, f = .002 + rnd() * .004, ph = rnd() * 6.3, col = rnd() < .62 ? P.lo : P.hi;
    g.strokeStyle = `rgba(${col},${(.05 + rnd() * .16) * P.k})`; g.lineWidth = .6 + rnd() * 1.8; g.beginPath();
    for (let x = -10; x <= W + 10; x += 16) { const y = y0 + Math.sin(x * f + ph) * a + Math.sin(x * f * 3.1 + ph) * a * .3; x < 0 ? g.moveTo(x, y) : g.lineTo(x, y) } g.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
/* brushed metal: fine rings round the middle, with the soft light sweep a turned disc has */
function brushedTex() {
  const W = 512, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'), m = W / 2;
  if (g.createConicGradient) { const cg = g.createConicGradient(.6, m, m); [[0, '#8d9296'], [.12, '#eef0f1'], [.25, '#8a8f93'], [.5, '#7d8286'], [.62, '#e9ebec'], [.75, '#878c90'], [1, '#8d9296']].forEach(([o, col]) => cg.addColorStop(o, col)); g.fillStyle = cg }
  else g.fillStyle = '#a9adb0';
  g.fillRect(0, 0, W, W);
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 360; i++) { g.strokeStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${.03 + rnd() * .05})`; g.lineWidth = .5 + rnd(); g.beginPath(); g.arc(m, m, rnd() * m, 0, 6.3); g.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
/* the soft light sweeps on the glass, like the window reflections in a product photo */
function sheenTex() {
  const W = 512, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d');
  g.translate(W / 2, W / 2); g.rotate(-.7);
  for (const [x, w, a] of [[-150, 70, .5], [-60, 22, .35], [120, 120, .22]]) { const lg = g.createLinearGradient(x - w, 0, x + w, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, `rgba(255,255,255,${a})`); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(x - w, -W, w * 2, W * 2) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

export function turntable({r: rend, scene, cam, canvas, stage, ids, get, onPick, still}) {
  const ground = scene.children.find(o => o.material && o.material.isShadowMaterial);
  const n = ids.length, STEP = 2 * Math.PI / n;
  /* the camera looks along the chord from the plate at the tip to the next one, so that one sits straight behind it */
  const AZ = -(Math.PI / 2 - STEP / 2);
  // sizes in plate diameters (the plate's rim is 1.645 from its middle, kit3d plate())
  const Dp = 3.29, r = 2.5 * Dp, Rg = r + .6 * Dp, Rt = Rg + .3 * Dp, gT = .036 * Dp, gap = .025 * Dp, wT = .12 * Dp, y0 = -(gT + gap);

  /* the table: wood top and a rounded edge (stands still) */
  const mats = {top: new THREE.MeshStandardMaterial({roughness: .5, metalness: 0, envMapIntensity: .35}),
    side: new THREE.MeshStandardMaterial({roughness: .55, metalness: 0, envMapIntensity: .3})};
  const wood = new THREE.Group(); wood.position.y = y0;
  const wTop = new THREE.Mesh(new THREE.CircleGeometry(Rt - .02 * Dp, 160).rotateX(-Math.PI / 2), mats.top); wTop.receiveShadow = true;
  const prof = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; prof.push(new THREE.Vector2(Rt - .02 * Dp + Math.sin(a) * .03 * Dp, -wT / 2 + Math.cos(a) * wT / 2)) }
  const wEdge = new THREE.Mesh(new THREE.LatheGeometry(prof.reverse(), 160), mats.side); wEdge.receiveShadow = true; wEdge.castShadow = true;
  wood.add(wTop, wEdge);

  /* the turntable: clear glass with a green edge, on a brushed metal bearing, a small metal cap in the middle */
  const metal = new THREE.MeshStandardMaterial({map: brushedTex(), metalness: 1, roughness: .32, envMapIntensity: 1});
  const glassTop = new THREE.MeshStandardMaterial({color: '#eef7f3', transparent: true, opacity: .14, roughness: .03, metalness: 0, envMapIntensity: 1.5, depthWrite: false});
  const glassEdge = new THREE.MeshStandardMaterial({color: '#5f9e88', transparent: true, opacity: .82, roughness: .08, metalness: 0, envMapIntensity: 1.2});
  const turn = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(Rg, Rg, gT, 160, 1), [glassEdge, glassTop, new THREE.MeshBasicMaterial({visible: false})]);
  glass.position.y = -gT / 2; glass.renderOrder = 2;
  const bearing = new THREE.Mesh(new THREE.CylinderGeometry(.72 * Dp, .72 * Dp, gap, 96, 1), metal); bearing.position.y = -gT - gap / 2; bearing.receiveShadow = true;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.16 * Dp, .17 * Dp, .02 * Dp, 64, 1), metal); cap.position.y = .01 * Dp; cap.castShadow = true;
  turn.add(bearing, glass, cap);
  const sheen = new THREE.Mesh(new THREE.CircleGeometry(Rg * .995, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({map: sheenTex(), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false}));
  sheen.position.y = .002; sheen.renderOrder = 3;
  decor(turn);
  const table = new THREE.Group(); table.add(wood, turn, sheen); scene.add(table);
  if (ground) ground.position.y = y0 - wT - .03;

  /* napkins and chopsticks laid round the middle of the glass, between the bearing cap and the plates */
  function decor(g) {
    const cloth = [new THREE.MeshStandardMaterial({color: '#f3eee6', roughness: .92, envMapIntensity: .3}), new THREE.MeshStandardMaterial({color: '#b3141f', roughness: .9, envMapIntensity: .25})];
    const ceramic = new THREE.MeshStandardMaterial({color: '#f6f4f0', roughness: .25, envMapIntensity: .8});
    const bamboo = new THREE.MeshStandardMaterial({color: '#c89a5c', roughness: .55, envMapIntensity: .4});
    const nap = new THREE.BoxGeometry(.36 * Dp, .018 * Dp, .36 * Dp); nap.translate(0, .009 * Dp, 0);
    const stick = (len) => { const s = new THREE.CylinderGeometry(.011 * Dp, .02 * Dp, len, 10, 1); s.rotateZ(Math.PI / 2); return s };
    const rest = new THREE.CapsuleGeometry(.03 * Dp, .14 * Dp, 4, 12); rest.rotateZ(Math.PI / 2);
    const place = (o, a, d, rot) => { o.position.set(Math.cos(a) * d, o.position.y, Math.sin(a) * d); o.rotation.y = rot; o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true } }); g.add(o) };
    for (let i = 0; i < 4; i++) { const a = TIP + STEP / 2 + i * Math.PI / 2;
      if (i % 2 === 0) { // a small stack of folded napkins, red on cream
        const s = new THREE.Group(); [1, 0].forEach((c, k) => { const m = new THREE.Mesh(nap, cloth[c]); m.position.y = k * .019 * Dp; m.rotation.y = (k - 1) * .12; s.add(m) });
        place(s, a, 1.2 * Dp, -a + .3) }
      else { // a chopstick rest with two pairs laid across it
        const s = new THREE.Group(), rs = new THREE.Mesh(rest, ceramic); rs.position.set(.42 * Dp, .03 * Dp, 0); rs.rotation.y = Math.PI / 2; s.add(rs);
        const len = 2.6 / 3.29 * Dp; for (const [z, tilt] of [[-.05, .03], [.05, -.02], [-.17, .05], [-.07, .01]]) { const m = new THREE.Mesh(stick(len), bamboo); m.position.set(0, .05 * Dp, z * Dp); m.rotation.set(0, tilt, -.06); s.add(m) }
        place(s, a, 1.15 * Dp, -a) } }
  }

  function theme() { const k = document.documentElement.dataset.theme === 'dark' ? 'walnut' : 'ash'; if (st.wood === k) return; st.wood = k;
    const t = woods[k] || (woods[k] = woodTex(k)); mats.top.map = t; mats.side.map = t; mats.side.color.set(k === 'walnut' ? '#8a8a8a' : '#b9b2a8'); mats.top.color.set(k === 'walnut' ? '#d6ccc6' : '#ffffff'); mats.top.envMapIntensity = k === 'walnut' ? .06 : .3; mats.top.roughness = k === 'walnut' ? .62 : .5;
    sheen.material.opacity = k === 'walnut' ? .07 : .2; glassTop.opacity = k === 'walnut' ? .03 : .06; glassTop.envMapIntensity = k === 'walnut' ? .5 : 1;
    mats.top.needsUpdate = mats.side.needsUpdate = true; st.dirty = true }
  const woods = {}, st = {pos: 0, from: 0, to: 0, t0: 0, ms: 1, anim: false, drag: null, vel: 0, dirty: true, shown: new Set(), rise: 0, born: new Map(), first: false, fading: false};
  theme(); new MutationObserver(theme).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});

  // the key light's soft shadow covers the whole table
  { const k = scene.children.find(o => o.isDirectionalLight && o.castShadow); if (k) { const c = k.shadow.camera, h = Rt + 1;
    Object.assign(c, {left: -h, right: h, top: h, bottom: -h}); c.updateProjectionMatrix(); if (k.shadow.mapSize.x !== 2048) { k.shadow.mapSize.set(2048, 2048); for (const t of ['map', 'mapPass']) if (k.shadow[t]) { k.shadow[t].dispose(); k.shadow[t] = null } } k.shadow.radius = 12 * (3.6 / h) * 2 } }

  /* the canvas runs from the top of the page to just under the thumbnails and from a little left of the stage to the edge
     of the screen, so the table is never cut inside the page: it melts out under the top bar and under the thumbnails */
  const picker = document.getElementById('picker');
  const wideQ = matchMedia('(min-width:1024px)'), hero = stage.closest('.hero') || stage.parentElement, rg = document.createRange();
  /* where the words on the left end: the right end of their actual lines of text (and of the buttons), not their boxes */
  function wordsRight() { let x = 0;
    for (const el of hero.querySelectorAll('h1, p, .kicker, #heroTag, .heroact button')) { if (!el.getClientRects().length || stage.contains(el)) continue;
      if (el.matches('button')) { x = Math.max(x, el.getBoundingClientRect().right); continue }
      rg.selectNodeContents(el); for (const q of rg.getClientRects()) if (q.width) x = Math.max(x, q.right) }
    return x }
  function layout() {
    const sr = stage.getBoundingClientRect(), pr0 = picker.getBoundingClientRect(), vw = document.documentElement.clientWidth, wide = wideQ.matches;
    const limit = wide ? wordsRight() + 28 : 0;   // the table must stay clear of the words, whole: never cut by the canvas edge
    const L = wide ? Math.round(Math.min(-60, limit - 20 - sr.left)) : -Math.round(sr.left), T = -Math.round(sr.top + scrollY), w = Math.round(vw - sr.left - L), h = Math.round(pr0.bottom - sr.top - T + 34);
    const py = y => y - sr.top - T;   // a page position (from getBoundingClientRect) in canvas pixels
    /* one column: the plate sits in the middle of the room between the words above the stage and the thumbnails, and the
       picture is fully hidden behind the title so the words keep their contrast */
    let prev = stage.previousElementSibling; while (prev && !prev.getClientRects().length) prev = prev.previousElementSibling;
    const above = prev ? prev.getBoundingClientRect().bottom : sr.top;
    const fadeTop = wide ? 118 : Math.round(py(above) + 36), clearTop = wide ? 0 : Math.round(py(above) - 6), fadeFrom = Math.round(py(pr0.top) - 30);
    Object.assign(canvas.style, {position: 'absolute', left: L + 'px', top: T + 'px', width: w + 'px', height: h + 'px'});
    const mask = `linear-gradient(to bottom,transparent ${clearTop}px,#000 ${fadeTop}px,#000 ${fadeFrom}px,transparent ${h}px)`;
    canvas.style.webkitMaskImage = canvas.style.maskImage = mask;
    const pr = Math.min(devicePixelRatio || 1, 2); rend.setPixelRatio(pr); rend.setSize(w, h);
    // where the plate in front sits and how big it is
    const room = py(pr0.top) - py(above);
    let ax = wide ? -L + sr.width * .57 : w / 2, ay = wide ? -T + sr.height * .6 : py(above) + room * .52,
      plateW = wide ? Math.min(540, sr.width * .73) : Math.min(w * .72, room * 1.25);
    const D = 8.39 * Dp;
    const T3 = new THREE.Vector3(r * Math.cos(TIP), .1 * Dp, r * Math.sin(TIP)), A = TIP + AZ;
    cam.position.set(T3.x + D * Math.cos(EL) * Math.cos(A), T3.y + D * Math.sin(EL), T3.z + D * Math.cos(EL) * Math.sin(A)); cam.lookAt(T3);
    cam.fov = 2 * Math.atan((Dp / D) * h / (2 * plateW)) * 180 / Math.PI; cam.aspect = w / h; cam.near = .5; cam.far = D * 4;
    cam.setViewOffset(w, h, w / 2 - ax, h / 2 - ay, w, h); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (wide) { // slide the picture right until the table's left edge is past the words
      let minX = 1e9; const e = new THREE.Vector3(); for (let i = 0; i < 96; i++) { const a = i / 96 * 2 * Math.PI; e.set(Math.cos(a) * (Rt + .03 * Dp), y0, Math.sin(a) * (Rt + .03 * Dp)).project(cam);
        if (e.z < 1) minX = Math.min(minX, (e.x + 1) / 2 * w) }
      const need = limit - sr.left - L; if (minX < need) { ax += need - minX; cam.setViewOffset(w, h, w / 2 - ax, h / 2 - ay, w, h); cam.updateProjectionMatrix() } }
    st.zT = D; st.dirty = true }
  new ResizeObserver(layout).observe(stage); addEventListener('resize', layout); document.fonts?.ready.then(layout); layout();

  const wrap = k => ((k % n) + n * 1.5) % n - n / 2;   // offset of dish j from the turn position, in (-n/2, n/2]
  function go(id, jump) {
    const j = ids.indexOf(id); if (j < 0) return; const to = st.pos + wrap(j - st.pos);
    if (jump || still) { st.pos = st.to = to; st.anim = false; st.dirty = true; return }
    st.from = st.pos; st.to = to; st.t0 = performance.now(); st.ms = 1000 + 180 * Math.max(0, Math.abs(to - st.pos) - 1); st.anim = true }

  /* a plate's patch on screen: its footprint and a little above for the food, in canvas pixels */
  const v = new THREE.Vector3(), box = [];
  for (const x of [-.55, .55]) for (const z of [-.55, .55]) for (const y of [0, .5]) box.push(new THREE.Vector3(x * Dp, y * Dp, z * Dp));
  function patch(m) { const W = canvas.width, H = canvas.height; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of box) { v.copy(p).add(m.position).project(cam); const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    return [x0, y0, x1 - x0, y1 - y0] }

  function frame(dt, rise) {
    const now = performance.now();
    let busy = st.fading || st.dirty || st.anim || !!st.drag || Math.abs(st.vel) > .0005 || rise > 0 || rise !== st.rise; st.rise = rise;
    if (st.anim) { const k = Math.min(1, (now - st.t0) / st.ms); st.pos = st.from + (st.to - st.from) * inOut(k); if (k >= 1) st.anim = false }
    else if (!st.drag && Math.abs(st.vel) > .0005) { st.pos += st.vel; st.vel *= .9; if (Math.abs(st.vel) < .002) { st.vel = 0; snap() } }
    if (!busy) return false; st.dirty = false;
    const y = -.25 * Dp * rise * rise * rise; table.position.y = y; turn.rotation.y = st.pos * STEP;
    const layers = [{objs: [table, ground].filter(Boolean), blur: 0}], seen = new Set(); st.fading = false;
    const W = canvas.width, H = canvas.height, pr = rend.getPixelRatio();
    for (let j = 0; j < n; j++) { const k = wrap(j - st.pos), m = get(ids[j]); if (!m) continue;
      const th = TIP + k * STEP; m.position.set(r * Math.cos(th), y, r * Math.sin(th)); m.rotation.set(0, -.4 - k * STEP, 0);
      v.copy(m.position).applyMatrix4(cam.matrixWorldInverse); const z = -v.z; if (z < cam.near) continue;
      const b = Math.min(10, 24 * Math.abs(1 - st.zT / z)) * pr, R = patch(m), pad = b * 3 + 4;
      if (R[0] > W || R[1] > H || R[0] + R[2] < 0 || R[1] + R[3] < 0) continue;   // off the picture: not drawn at all
      seen.add(m); if (m.parent !== scene) scene.add(m); m.visible = true;
      // a plate that was still being readied when the table first showed fades in when it arrives, instead of popping in
      if (!st.born.has(m)) st.born.set(m, st.first ? now : now - 1e4); const fade = Math.min(1, (now - st.born.get(m)) / 450); if (fade < 1) st.fading = true;
      layers.push({objs: [m], blur: b, alpha: fade, z, rect: [R[0] - pad, R[1] - pad, R[2] + pad * 2, R[3] + pad * 2]}) }
    for (const m of st.shown) if (!seen.has(m)) scene.remove(m); st.shown = seen;
    layers.sort((a, b) => (b.z || 1e9) - (a.z || 1e9));   // the table first, then the plates far to near
    rend.passes(layers, true); st.first = true;
    return true }

  /* drag: the glass is grabbed where the cursor is and that spot follows the cursor round the middle, whichever way you
     move; let go and it eases on to the nearest plate. A click on another plate turns to it. */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function onGlass(e) { const b = canvas.getBoundingClientRect(); ndc.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1);
    ray.setFromCamera(ndc, cam); return ray.ray.intersectPlane(plane, hit) ? hit : null }
  const ang = p => Math.atan2(p.z, p.x), unwrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
  function snap() { const j = Math.round(st.pos); const id = ids[((j % n) + n) % n]; st.from = st.pos; st.to = j; st.t0 = performance.now(); st.ms = 420 + 300 * Math.abs(j - st.pos); st.anim = true; onPick(id) }
  canvas.addEventListener('pointerdown', e => { if (e.button) return; const p = onGlass(e); if (!p) return;
    st.drag = {a: ang(p), start: ang(p), last: ang(p), pos: st.pos, far: Math.hypot(p.x, p.z) > .6 * Dp, x: e.clientX, y: e.clientY, moved: false}; st.anim = false; st.vel = 0; canvas.setPointerCapture(e.pointerId) });
  canvas.addEventListener('pointermove', e => { const d = st.drag; if (!d) return; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true;
    const p = onGlass(e); if (!p || !d.far || Math.hypot(p.x, p.z) < .6 * Dp) return;
    const a = ang(p); d.a += unwrap(a - d.last); d.last = a;   // the angle swept so far, round the middle of the glass
    const np = d.pos - (d.a - d.start) / STEP; st.vel = np - st.pos; st.pos = np });
  const up = e => { const d = st.drag; if (!d) return; st.drag = null;
    if (d.moved) { st.pos += st.vel * 6; st.vel = 0; snap(); return }
    // a click: turn to the plate under the cursor, if it is not the one in front already
    const p = onGlass(e); if (!p) return; let best = null, bd = .62 * Dp;
    for (let j = 0; j < n; j++) { const k = wrap(j - st.pos), th = TIP + k * STEP, dd = Math.hypot(p.x - r * Math.cos(th), p.z - r * Math.sin(th)); if (dd < bd) { bd = dd; best = j } }
    if (best !== null && Math.abs(wrap(best - st.pos)) > .3) onPick(ids[best]) };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  return {go, frame, get held() { return !!st.drag }, get pos() { return st.pos }, redraw() { st.dirty = true }}
}
