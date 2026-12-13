/* Turntable hero (test branch, desktop only).
   The plates sit on a wooden lazy Susan seen from its corner: the table comes in from the right edge of the screen and the
   chosen dish sits on its near left tip. Picking a dish turns the table; only the plate in front and its two neighbours
   are shown (the next dish waits straight behind, the last one leaves toward you at the right edge). Depth of field: each
   plate is drawn in its own layer with a blur that grows with its distance from the plate in focus, like a lens. */
import * as THREE from 'three';

const STEP = 70 * Math.PI / 180;        // one dish = 70 degrees of turn: the next plate then sits straight behind the tip
const TIP = Math.PI;                     // the chosen plate sits at -x of the table
const AZ = -55 * Math.PI / 180, EL = 25 * Math.PI / 180;   // the camera looks at the tip from the front left, a little above
const out = t => 1 - Math.pow(1 - t, 3), inOut = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

function woodTex(kind) {
  const W = 1024, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d');
  const P = kind === 'walnut' ? {base: '#3e2418', lo: [22, 10, 5], hi: [104, 70, 50], k: .6} : {base: '#c9a57a', lo: [140, 98, 58], hi: [238, 214, 178], k: 1};
  g.fillStyle = P.base; g.fillRect(0, 0, W, W);
  let seed = kind === 'walnut' ? 7 : 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // long grain lines that wander a little, darker and lighter, a few wide soft bands under them
  for (let i = 0; i < 26; i++) { const y = rnd() * W, h = 20 + rnd() * 90, col = rnd() < .5 ? P.lo : P.hi;
    g.fillStyle = `rgba(${col},${.04 + rnd() * .06})`; g.fillRect(0, y, W, h) }
  for (let i = 0; i < 520; i++) { const y0 = rnd() * W, a = 2 + rnd() * 6, f = .002 + rnd() * .004, ph = rnd() * 6.3, col = rnd() < .62 ? P.lo : P.hi;
    g.strokeStyle = `rgba(${col},${(.05 + rnd() * .16) * P.k})`; g.lineWidth = .6 + rnd() * 1.8; g.beginPath();
    for (let x = -10; x <= W + 10; x += 16) { const y = y0 + Math.sin(x * f + ph) * a + Math.sin(x * f * 3.1 + ph) * a * .3; x < 0 ? g.moveTo(x, y) : g.lineTo(x, y) } g.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}

export function turntable({r: rend, scene, cam, canvas, stage, ids, get, onPick, still}) {
  const core = rend.core;
  const ground = scene.children.find(o => o.material && o.material.isShadowMaterial);
  // sizes are measured from a real plate (set in size()); the mock-up was drawn with a 0.62 plate, these keep its proportions
  let Dp = 2.2, r, Rt, thk;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 160, 1), []);
  const woods = {}, mats = {top: new THREE.MeshStandardMaterial({roughness: .52, metalness: 0, envMapIntensity: .35}),
    side: new THREE.MeshStandardMaterial({roughness: .6, metalness: 0, envMapIntensity: .25})};
  top.material = [mats.side, mats.top, mats.side]; top.receiveShadow = true; top.castShadow = true;
  const groove = new THREE.Mesh(new THREE.RingGeometry(.995, 1.005, 200).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0, transparent: true, opacity: .13, depthWrite: false}));
  const table = new THREE.Group(); table.add(top, groove); scene.add(table);
  const st = {pos: 0, from: 0, to: 0, t0: 0, ms: 1, anim: false, drag: null, vel: 0, dirty: true, shown: new Map(), rise: 0, born: new Map(), first: false, fading: false};

  function theme() { const k = document.documentElement.dataset.theme === 'dark' ? 'walnut' : 'ash'; if (st.wood === k) return; st.wood = k;
    const t = woods[k] || (woods[k] = woodTex(k)); mats.top.map = t; mats.side.map = t; mats.side.color.set(k === 'walnut' ? '#8a8a8a' : '#b9b2a8'); mats.top.color.set(k === 'walnut' ? '#d6ccc6' : '#ffffff'); mats.top.envMapIntensity = k === 'walnut' ? .18 : .35;
    mats.top.needsUpdate = mats.side.needsUpdate = true; st.dirty = true }
  theme(); new MutationObserver(theme).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});

  function size() { // everything is in plate diameters: the plate's rim is 1.645 from its middle (kit3d plate())
    Dp = 3.29;
    r = 1.69 * Dp; Rt = 2.29 * Dp; thk = .11 * Dp;
    top.scale.set(Rt, thk, Rt); top.position.y = -thk / 2 - .012; groove.scale.setScalar(r + .58 * Dp); groove.position.y = .002;
    if (ground) ground.position.y = -thk - .03;
    const k = scene.children.find(o => o.isDirectionalLight && o.castShadow); if (k) { const c = k.shadow.camera, h = Rt + 1.5;
      Object.assign(c, {left: -h, right: h, top: h, bottom: -h}); c.updateProjectionMatrix(); if (k.shadow.mapSize.x !== 2048) { k.shadow.mapSize.set(2048, 2048); for (const t of ['map', 'mapPass']) if (k.shadow[t]) { k.shadow[t].dispose(); k.shadow[t] = null } } k.shadow.radius = 12 * (3.6 / h) * 2 }
    layout() }

  /* the canvas covers the right side of the hero, from a little left of the stage to the edge of the screen, from under the
     top bar to the thumbnails, so the table is only ever cut by the screen's edge, never by a fade */
  function layout() {
    const sr = stage.getBoundingClientRect(), vw = document.documentElement.clientWidth, L = -60, T = -26;
    const w = Math.round(vw - sr.left - L), h = Math.round(sr.height + 40 - T);
    Object.assign(canvas.style, {position: 'absolute', left: L + 'px', top: T + 'px', width: w + 'px', height: h + 'px'});
    const pr = Math.min(devicePixelRatio || 1, 2); rend.setPixelRatio(pr); rend.setSize(w, h);
    // where the tip sits (as in the mock-up: just left of the stage's middle, a little below it) and how big its plate is
    const ax = -L + sr.width * .48, ay = -T + sr.height * .62, plateW = Math.min(420, sr.width * .6);
    const D = 8.39 * Dp; if (!r) return;
    const T3 = new THREE.Vector3(r * Math.cos(TIP), .1 * Dp, r * Math.sin(TIP)), A = TIP + AZ;
    cam.position.set(T3.x + D * Math.cos(EL) * Math.cos(A), T3.y + D * Math.sin(EL), T3.z + D * Math.cos(EL) * Math.sin(A)); cam.lookAt(T3);
    cam.fov = 2 * Math.atan((Dp / D) * h / (2 * plateW)) * 180 / Math.PI; cam.aspect = w / h; cam.near = .5; cam.far = D * 4;
    cam.setViewOffset(w, h, w / 2 - ax, h / 2 - ay, w, h); cam.updateProjectionMatrix(); st.zT = D; st.dirty = true }
  new ResizeObserver(layout).observe(stage); addEventListener('resize', layout);

  const n = ids.length, wrap = k => ((k % n) + n * 1.5) % n - n / 2;   // offset of dish j from the turn position, in (-n/2, n/2]
  /* turn to a dish the short way round; a hand pick takes about a second, a few dishes away a little longer */
  function go(id, jump) {
    const j = ids.indexOf(id); if (j < 0) return; const to = st.pos + wrap(j - st.pos);
    if (jump || still) { st.pos = st.to = to; st.anim = false; st.dirty = true; return }
    st.from = st.pos; st.to = to; st.t0 = performance.now(); st.ms = 950 + 170 * Math.max(0, Math.abs(to - st.pos) - 1); st.anim = true }

  const v = new THREE.Vector3();
  function frame(dt, rise) {
    if (!r) size();
    const now = performance.now();
    let busy = st.fading || st.dirty || st.anim || !!st.drag || Math.abs(st.vel) > .0005 || rise > 0 || rise !== st.rise; st.rise = rise;
    if (st.anim) { const k = Math.min(1, (performance.now() - st.t0) / st.ms); st.pos = st.from + (st.to - st.from) * inOut(k); if (k >= 1) st.anim = false }
    else if (!st.drag && Math.abs(st.vel) > .0005) { st.pos += st.vel; st.vel *= .9; if (Math.abs(st.vel) < .002) { st.vel = 0; snap() } }
    if (!busy) return false; st.dirty = false;
    const y = -.25 * Dp * rise * rise * rise; table.position.y = y; table.rotation.y = st.pos * STEP;
    // the plates in view: the one at the tip and one either side, fading out past them
    const layers = [{objs: [table, ground].filter(Boolean), blur: 0}], seen = new Set(); st.fading = false;
    for (let j = 0; j < n; j++) { const k = wrap(j - st.pos); if (Math.abs(k) > 1.6) continue; const m = get(ids[j]); if (!m) continue; seen.add(m);
      if (m.parent !== scene) scene.add(m); m.visible = true;
      /* a plate that was still being built fades in when it is ready, instead of popping in */
      if (!st.born.has(m)) st.born.set(m, st.first ? now : now - 1e4); const fade = Math.min(1, (now - st.born.get(m)) / 450); if (fade < 1) st.fading = true;
      const th = TIP + k * STEP; m.position.set(r * Math.cos(th), y, r * Math.sin(th)); m.rotation.set(0, -.4 - k * STEP, 0);
      v.copy(m.position).applyMatrix4(cam.matrixWorldInverse); const z = -v.z, b = Math.min(9, 22 * Math.abs(1 - st.zT / z)) * rend.getPixelRatio();
      layers.push({objs: [m], blur: b, alpha: fade * Math.max(0, Math.min(1, (1.6 - Math.abs(k)) / .5)), z}) }
    for (const m of st.shown.keys()) if (!seen.has(m)) scene.remove(m); st.shown = new Map([...seen].map(m => [m, 1]));
    layers.sort((a, b) => (b.z || 1e9) - (a.z || 1e9));   // the table first, then the plates far to near
    cam.updateMatrixWorld(); rend.passes(layers, true); st.first = true;
    return true }

  /* drag turns the whole table; let go and it eases on to the nearest plate */
  const pxPerDish = () => Math.max(180, canvas.clientWidth * .32);
  function snap() { const j = Math.round(st.pos); const id = ids[((j % n) + n) % n]; st.from = st.pos; st.to = j; st.t0 = performance.now(); st.ms = 420 + 300 * Math.abs(j - st.pos); st.anim = true; onPick(id) }
  canvas.addEventListener('pointerdown', e => { if (e.button) return; st.drag = {x: e.clientX, pos: st.pos, t: performance.now()}; st.anim = false; st.vel = 0; canvas.setPointerCapture(e.pointerId) });
  canvas.addEventListener('pointermove', e => { if (!st.drag) return; const p = st.drag.pos + (e.clientX - st.drag.x) / pxPerDish(); st.vel = p - st.pos; st.pos = p });
  const up = () => { if (!st.drag) return; const moved = Math.abs(st.pos - st.drag.pos) > .02; st.drag = null; if (moved) { st.pos += st.vel * 6; st.vel = 0; snap() } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  return {go, frame, get held() { return !!st.drag }, get pos() { return st.pos }, redraw() { st.dirty = true }}
}
