/* The delivery bag in the order finale (tools/blender/bag.py -> public/models/bag.glb): the body of the
   owner's kraft bag with a new paper sleeve, "Top", standing open above it. The order drops in through the
   open top; then the sleeve's sides fold in, its walls flatten together and it rolls down toward the front
   into a tight roll, and the round 饱到 sticker seals the roll down onto the bag's face. Edit order runs it back open.
   The sleeve is moved here, vertex by vertex, from its open rest shape: fold (0..1), then roll (0..1).
   饱到 / Bao Dao are printed in the browser (where the brush font lives) onto the "Print" layer.
   The site shows only the WhatsApp number, so the bag carries the brand alone. Renders only while open. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {stageScene,renderer,fit,build} from './kit3d.js';

function printTex() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  /* the Print layer's UV is the front wall, left to right and bottom (v=0) to top, flipped for glTF */
  const at = v => (1 - v) * S;
  x.fillStyle = '#1b1714'; x.textAlign = 'center';
  x.font = `400 ${S * .3}px "Zhi Mang Xing"`; x.fillText('饱到', S / 2, at(.45));
  x.font = `600 ${S * .07}px Onest`; x.fillText('Bao', S / 2, at(.32)); x.fillText('Dao', S / 2, at(.25));
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/* the sticker's outline alone (alpha maps read green: white inside the circle) */
function discAlpha() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 1.5, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill();
  return new THREE.CanvasTexture(c);
}
/* the seal: the real Bao Dao sticker, which is the logo (the same image as the top bar's). Drawn up to 1024 px with smoothing
   so it mipmaps cleanly; transparent outside its circle */
/* `base` is the site's absolute address. A relative one broke the seal: the bag is often prepared while a dish window is open,
   when the page's address is /dish/<name>/, so logo.png was looked for there and the sticker stayed see-through.
   Resolves once the picture is drawn; a failed download is tried twice more */
async function stickerTex(base) {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  for (let n = 0; n < 3; n++) {
    const im = new Image(); im.src = base + 'logo.png' + (n ? '?r=' + n : '');
    try { await im.decode(); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, S, S); t.needsUpdate = true; break; } catch (e) { await new Promise(r => setTimeout(r, 600 * (n + 1))); }
  }
  return t;
}
const clamp = v => Math.max(0, Math.min(1, v)), smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const inOut = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

/* `wait` is a pause until the page is calm (main.js passes idleP: idle and no tap, scroll or key for a moment). Setting the
   bag up is split into short steps with these pauses between them: in one go it held the phone for well over a second, so
   a tap on the order pill made just after adding a dish did nothing until it had finished */
export async function createBag(canvas, base, wait = () => new Promise(r => setTimeout(r, 0))) {
  const scene = stageScene(), cam = new THREE.PerspectiveCamera(27, 1, .1, 60);
  const r = renderer(canvas, scene, cam);
  const draco = new DRACOLoader(); draco.setDecoderPath(base + 'draco/');
  const gl = new GLTFLoader(); gl.setDRACOLoader(draco);
  const gltf = await gl.loadAsync(base + 'models/bag.glb'); draco.dispose(); await wait();
  /* a pivot at the base, so the bag squashes against the ground rather than about its middle */
  const pivot = new THREE.Group(); scene.add(pivot); const bag = gltf.scene; pivot.add(bag);
  const body = bag.getObjectByName('Bag'), top = bag.getObjectByName('Top'), print = bag.getObjectByName('Print');
  for (const m of [body, top]) { m.castShadow = m.receiveShadow = true; m.material.envMapIntensity = .4; m.material.side = THREE.DoubleSide; }
  print.material = new THREE.MeshStandardMaterial({ map: printTex(), transparent: true, roughness: .9, envMapIntensity: .3, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  print.receiveShadow = true;
  /* the open sleeve as modelled (1.25) stood too tall over the 1.62 body: squeeze it down to half,
     from its base, before anything is measured. The rolled bag ends at the same height either way */
  { const p = top.geometry.attributes.position; let lo = Infinity, hi = -Infinity; for (let i = 0; i < p.count; i++) { lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)) }
    /* the model's top edge is deckled (every other point ±0.012 about the edge; the next row down is 0.0195 lower): cut it straight at the lowest teeth */
    const edge = hi - .024; for (let i = 0; i < p.count; i++) if (p.getY(i) > edge - .004) p.setY(i, edge);
    for (let i = 0; i < p.count; i++) p.setY(i, lo + (p.getY(i) - lo) * .5); /* the modelled crumples, squeezed to half height, read as crinkled: pull every point most of the way back
       onto the straight wall above its own spot on the cut edge, keeping a third of the crumple */
    const ring = []; let cx = 0, cz = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < lo + .004) { ring.push([p.getX(i), p.getZ(i)]); cx += p.getX(i); cz += p.getZ(i) }
    cx /= ring.length; cz /= ring.length; for (const q of ring) q.push(Math.atan2(q[1] - cz, q[0] - cx)); ring.sort((a, b) => a[2] - b[2]);
    const near = a => { let lo2 = 0, hi2 = ring.length - 1; while (hi2 - lo2 > 1) { const m = (lo2 + hi2) >> 1; if (ring[m][2] < a) lo2 = m; else hi2 = m } return Math.abs(ring[lo2][2] - a) < Math.abs(ring[hi2][2] - a) ? ring[lo2] : ring[hi2] };
    for (let i = 0; i < p.count; i++) { if (p.getY(i) < lo + .004) continue; const q = near(Math.atan2(p.getZ(i) - cz, p.getX(i) - cx)); p.setX(i, q[0] + (p.getX(i) - q[0]) * .35); p.setZ(i, q[1] + (p.getZ(i) - q[1]) * .35) }
    p.needsUpdate = true; top.geometry.computeBoundingBox(); top.geometry.computeBoundingSphere(); }
  if (top.material.normalScale) top.material.normalScale.set(.4, .4);
  await wait();
  /* phones: the bag fills only a corner of a small screen, so its 2048 px paper maps are halved (1024). Uploading one full
     map to the graphics card took about 0.3 s even on a desktop, long enough to swallow a tap */
  if (matchMedia('(max-width: 620px), (pointer: coarse)').matches) {
    const maps = new Set(); for (const m of [body, top]) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (m.material[k]) maps.add(m.material[k]);
    for (const t of maps) { const im = t.image; if (!im || !im.width || im.width <= 1024) continue; await wait();
      const c = document.createElement('canvas'); c.width = im.width / 2; c.height = im.height / 2; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      t.image = c; t.needsUpdate = true; if (im.close) im.close(); }
  }

  /* stand it on the ground, centred; frame the camera on the open bag, a little from above to see in */
  const box = new THREE.Box3().setFromObject(bag), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  bag.position.set(-mid.x, -box.min.y, -mid.z);
  const H = size.y, target = new THREE.Vector3(0, H * .44, 0);
  const dist = H * 1.95 / 2 / Math.tan(THREE.MathUtils.degToRad(13.5)), dir = new THREE.Vector3(1.6, 2.1, 6.4).normalize();
  cam.userData = { target, base: dir.multiplyScalar(dist).add(target), minAspect: .9 };
  cam.position.copy(cam.userData.base); cam.lookAt(target);

  /* the sleeve: rest (open) positions, measured in the Top mesh's own space */
  const g = top.geometry, pos = g.attributes.position, rest = Float32Array.from(pos.array), n = pos.count;
  let Y0 = Infinity, Y1 = -Infinity; for (let i = 0; i < n; i++) { const y = rest[i * 3 + 1]; Y0 = Math.min(Y0, y); Y1 = Math.max(Y1, y); }
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i++) if (rest[i * 3 + 1] < Y0 + .01) { x0 = Math.min(x0, rest[i * 3]); x1 = Math.max(x1, rest[i * 3]); z0 = Math.min(z0, rest[i * 3 + 2]); z1 = Math.max(z1, rest[i * 3 + 2]); }
  const CX = (x0 + x1) / 2, CZ = (z0 + z1) / 2, W = x1 - x0, D = z1 - z0, L = Y1 - Y0 - .012;
  const S1 = .22, PLANE = D * .12, R0 = .075, TURN = .03, LMAX = L - S1 - .04;
  /* where a point of the open sleeve goes for a given fold and roll. xr, zr: across and through the bag
     from its centre; s: height up the sleeve. Returns [x, y, z] relative to (CX, Y0, CZ) and the roll angle */
  function place(xr, s, zr, fold, roll, out) {
    const p = fold * smooth(s / S1);
    /* the side gussets tuck in as a V while front and back come together on a plane a little forward */
    const tuck = Math.max(0, D / 2 - Math.abs(zr)) * p * .92 * smooth((Math.abs(xr) - (W / 2 - .22)) / .2);
    let x = xr - Math.sign(xr) * tuck, z = zr + (PLANE - zr) * p * .965, y = s;
    const ell = roll * LMAX, sEnd = L - ell; let th = 0;
    if (s > sEnd) {
      /* rolled toward the front: the top edge goes innermost, each turn a little tighter */
      const a = s - sEnd; th = a / R0; const rr = R0 - TURN * th / (Math.PI * 2) - (z - PLANE);
      y = sEnd + rr * Math.sin(th); z = PLANE + R0 - rr * Math.cos(th);
    }
    out[0] = x; out[1] = y; out[2] = z; return th;
  }
  const tmp = [0, 0, 0], tmp0 = [0, 0, 0];
  const st = { fold: 0, roll: 0, shown: -1 };
  function shape() {
    const key = st.fold * 7 + st.roll * 13; if (key === st.shown) return; st.shown = key;
    const a = pos.array;
    for (let i = 0; i < n; i++) {
      const j = i * 3; place(rest[j] - CX, rest[j + 1] - Y0, rest[j + 2] - CZ, st.fold, st.roll, tmp);
      a[j] = tmp[0] + CX; a[j + 1] = tmp[1] + Y0; a[j + 2] = tmp[2] + CZ;
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
  }

  /* the sticker: the big round 饱到 seal, pressed on so it really closes the bag, as on a real takeaway bag: draped over
     the front of the roll, wrapped under it, taut across the fold and down onto the bag's face.
     The path is taken from the sealed shape itself (place() at fold 1, roll 1), in the Top mesh's own space */
  const DIA = .78, sEnd = L - LMAX, RS = R0 + .012, yc = sEnd, zc = PLANE + R0, fz = D / 2;
  const path = [];
  for (let k = 0; k <= 24; k++) { const f = THREE.MathUtils.degToRad(110 - k * (110 + 108) / 24); path.push([yc + RS * Math.sin(f), zc + RS * Math.cos(f)]) }
  for (let k = 0; k <= 16; k++) { const sv = .13 * (1 - k / 16); place(0, sv, fz, 1, 1, tmp0); path.push([tmp0[1], tmp0[2] + .008]) }
  for (let k = 1; k <= 12; k++) path.push([-k * .025, fz + .008]);
  const cum = [0]; for (let k = 1; k < path.length; k++) cum.push(cum[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]));
  const LEN = cum[cum.length - 1], at = d => { let k = 1; while (k < cum.length - 1 && cum[k] < d) k++; const t = (d - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]); return [path[k - 1][0] + (path[k][0] - path[k - 1][0]) * t, path[k - 1][1] + (path[k][1] - path[k - 1][1]) * t] };
  /* the disc's top edge starts up on the face of the roll; it spans the folded top and its bottom laps over the edge onto the bag's face */
  const DC = RS * THREE.MathUtils.degToRad(110 - 50) + DIA / 2;
  const sg = new THREE.PlaneGeometry(DIA, DIA, 32, 64), sp = sg.attributes.position;
  const px = CX, py = yc + Y0, pz = zc + RS + CZ; /* the front of the roll: the sticker settles from here */
  /* each vertex keeps its place across the disc (x) and its distance along the path (u) */
  const su = new Float32Array(sp.count), sx = new Float32Array(sp.count);
  for (let i = 0; i < sp.count; i++) { su[i] = DC - sp.getY(i); sx[i] = sp.getX(i); }
  const U0 = DC - DIA / 2, U1 = DC + DIA / 2;
  /* stuck on: a hand lays it down from its top edge. Up to the contact line F it lies on the paper; past F it is still held
     off: it leaves along the line from F that just clears the rest of the surface (so it never dips into the bag, even
     where the path tucks under the roll), tilted th further out and curling a little away (a circular arc); lift raises it all.
     Outward from a direction (y, z) is (z, -y) */
  const lay = (F, th, lift) => {
    const P = at(F), E = at(U1 + .02); let ry = E[0] - P[0], rz = E[1] - P[1]; const rl = Math.hypot(ry, rz) || 1; ry /= rl; rz /= rl;
    let best = -9;
    for (let k = 0; k < path.length; k++) if (cum[k] > F + .002 && cum[k] <= U1 + .02) {
      const wy = path[k][0] - P[0], wz = path[k][1] - P[1]; best = Math.max(best, Math.atan2(wy * rz - wz * ry, wy * ry + wz * rz));
    }
    if (best > -9) { const c = Math.cos(best), sn = Math.sin(best), y2 = ry * c + rz * sn, z2 = rz * c - ry * sn; ry = y2; rz = z2; }
    const ty = ry, tz = rz, ny = tz, nz = -ty, KC = .08;
    for (let i = 0; i < sp.count; i++) {
      let y, z; const s = su[i] - F;
      if (s <= 0) [y, z] = at(su[i]);
      else { const c = (Math.sin(th + KC * s) - Math.sin(th)) / KC, n = (Math.cos(th) - Math.cos(th + KC * s)) / KC; y = P[0] + ty * c + ny * n; z = P[1] + tz * c + nz * n; }
      sp.setXYZ(i, CX + sx[i] - px, y + ny * lift + Y0 - py, z + nz * lift + CZ - pz);
    }
    sp.needsUpdate = true; sg.computeVertexNormals(); sg.computeBoundingSphere();
  };
  lay(U1, 0, 0); await wait();
  /* printed face out; its back is the plain backing paper (seen while it is still held off the bag) */
  const seal = await stickerTex(base);
  const sticker = new THREE.Mesh(sg, new THREE.MeshPhysicalMaterial({ map: seal, transparent: true, depthWrite: false, roughness: .6, clearcoat: .15, clearcoatRoughness: .5, envMapIntensity: .25, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.FrontSide }));
  const backing = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0xece6da, alphaMap: discAlpha(), transparent: true, depthWrite: false, roughness: .8, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.BackSide }));
  sticker.castShadow = backing.castShadow = false; sticker.receiveShadow = backing.receiveShadow = true;
  await wait();
  const hold = new THREE.Group(); hold.position.set(px, py, pz); hold.add(sticker, backing); top.add(hold); hold.visible = false;
  let laid = -1;
  const stickAt = k => {
    if (k === laid) return; laid = k;
    const io = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    if (k < .22) { const a = io(k / .22); lay(U0, .3, (1 - a) * .12); }            /* brought in, held at an angle, then its top edge touches the roll */
    else { const a = io((k - .22) / .78); lay(U0 + (U1 - U0 + .01) * a, .3 - .26 * a, 0); } /* smoothed down over the roll and the fold onto the face */
  };

  const state = { run: false, last: 0, sway: 0, squash: 0, vel: 0, stick: 0, press: 0, busy: 0, f: 0 };
  function pose(dt) {
    /* the give: a damped spring, kicked by each card landing and by the press; damped close to critical, so it gives once and settles instead of wobbling */
    state.vel += (-state.squash * 260 - state.vel * 28) * dt; state.squash += state.vel * dt;
    const q = state.squash + state.press * .05;
    pivot.scale.set(1 + q * .5, 1 - q, 1 + q * .5);
    const k = clamp(state.stick);
    /* stuck on from the top edge down (and peeled back off the same way when the order is edited) */
    hold.visible = state.stick > 0; stickAt(k); sticker.material.opacity = backing.material.opacity = Math.min(1, k * 10);
    pivot.rotation.y = -.3 + Math.sin(state.sway) * .05;
    shape();
  }
  function frame(now) {
    if (!state.run) return;
    const dt = Math.min(.05, (now - (state.last || now)) / 1000); state.last = now;
    state.sway += dt * .6; pose(dt);
    /* the shadow map (the heaviest part of a frame) is redrawn only while something moves; during the slow idle sway, every 6th frame */
    r.draw(state.busy > 0 || Math.abs(state.vel) > .002 || Math.abs(state.squash) > .0005 || state.f++ % 6 === 0); requestAnimationFrame(frame);
  }
  const tween = (obj, key, to, ms, ease = inOut) => new Promise(done => {
    const from = obj[key], t0 = performance.now(); state.busy++;
    const step = now => { const k = Math.min(1, (now - t0) / ms); obj[key] = from + (to - from) * ease(k); if (k < 1) requestAnimationFrame(step); else { state.busy--; done(); } };
    requestAnimationFrame(step);
  });
  const lin = k => k;

  /* what goes in: each ordered dish as its own 3D plate, shrunk to fit the bag, lowered in one after another
     (each is built just before it drops, so the work is spread out), then chopsticks in their paper sleeve and
     napkins on top. Once the bag is sealed they are hidden, so the closed bag costs no more to draw than before */
  const inside = new THREE.Group(); pivot.add(inside);
  const FIT = Math.min(size.x, size.z) * .78, PLATE = 3.3;
  let EXTRA = null;
  const extras = () => EXTRA || (EXTRA = (() => {
    /* a plain pair of wooden chopsticks, as the kitchen sends them: about 21 cm, square-ish and tapered, laid flat across the top */
    const wood = new THREE.MeshStandardMaterial({ color: '#e2c595', roughness: .7 }), sticks = new THREE.Group(), L2 = Math.min(H * .66, Math.hypot(size.x, size.z) * .78);
    for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.009, .016, L2, 4).rotateY(Math.PI / 4).rotateZ(Math.PI / 2), wood); c.position.set(0, 0, sx * .02); c.rotation.y = sx * .03; sticks.add(c); }
    const paper = new THREE.MeshStandardMaterial({ color: '#f5f2ea', roughness: .95 }), napkins = new THREE.Group();
    for (let i = 0; i < 2; i++) { const n = new THREE.Mesh(new THREE.BoxGeometry(FIT * .72, .012, FIT * .72), paper); n.position.y = i * .014; n.rotation.y = i * .35; napkins.add(n); }
    return { sticks, napkins };
  })());
  /* drop one object from above the frame to its resting height, settling with a small give */
  const drop = (o, y1, ms, tilt) => new Promise(done => {
    const y0 = H * 1.6, t0 = performance.now(), r0 = o.rotation.x, rz = o.rotation.z; o.position.y = y0; inside.add(o); state.busy++;
    const step = now => { const k = Math.min(1, (now - t0) / ms), f = k * k; o.position.y = y0 + (y1 - y0) * f; o.rotation.x = r0 * (1 - f); o.rotation.z = rz + tilt * (1 - f);
      if (k < 1) requestAnimationFrame(step); else { state.busy--; state.vel += .4; done(); } };
    requestAnimationFrame(step);
  });
  const clearInside = () => { for (const c of [...inside.children]) inside.remove(c); inside.visible = true; };
  async function fill(lines) {
    clearInside(); let y = .03; const s = FIT / PLATE, drops = [], yieldNow = () => new Promise(r => setTimeout(r, 0));
    const put = (o, h, x, z) => { o.scale.multiplyScalar(s); o.position.set(x, 0, z); o.rotation.set((Math.random() - .5) * .5, Math.random() * 6.28, 0);
      o.traverse(m => { if (m.isMesh) m.castShadow = false; }); drops.push(drop(o, y, 650, (Math.random() - .5) * .4)); y += h * s; };
    for (const l of lines) {
      const m = l.m ? l.m() : build(l.id, l.o), dips = (m.userData.layers || []).filter(k => /Soy|Chili oil/.test(k.name));
      /* the dumplings' sauce dishes travel as their own little dishes on top */
      for (const d of dips) m.remove(d.obj);
      put(m, .55, 0, 0);
      for (const [i, d] of dips.entries()) { await new Promise(r => setTimeout(r, 180)); d.obj.position.set(0, 0, 0); put(d.obj, i ? .2 : 0, (i ? 1 : -1) * FIT * .2, 0); }
      await yieldNow(); await new Promise(r => setTimeout(r, 300));
    }
    const { sticks, napkins } = extras();
    await new Promise(r => setTimeout(r, 120));
    napkins.position.set(0, 0, 0); napkins.rotation.set(.3, 0, 0); drops.push(drop(napkins, Math.min(y + .01, H * .5), 700, -.2));
    await new Promise(r => setTimeout(r, 300));
    sticks.position.set(0, 0, 0); sticks.rotation.set(0, Math.atan2(size.z, size.x) * .8, 0); drops.push(drop(sticks, Math.min(y + .05, H * .5), 650, .25));
    await Promise.all(drops);
  }
  shape();
  /* prepare the shaders and upload the paper textures now (this runs in the background, ahead of Pack my order) */
  await wait(); const idle = wait;
  /* the sticker, chopsticks and napkins are prepared too (compiling skips hidden things), then one frame is drawn so every buffer is already on the graphics card */
  const ex = extras(); await wait(); hold.visible = true; inside.add(ex.sticks, ex.napkins);
  try { await (r.compileAsync ? r.compileAsync(scene, cam) : r.compile(scene, cam)); for (const m of [body, top, print]) for (const k of ['map', 'normalMap', 'roughnessMap']) if (m.material[k]) { await idle(); r.initTexture(m.material[k]); } await idle(); r.draw(); } catch (e) {} finally { inside.remove(ex.sticks, ex.napkins); hold.visible = false; }
  const small = matchMedia('(max-width: 620px), (pointer: coarse)');
  return {
    /* phones draw the finale a little below their full density: hardly visible, much less work per frame */
    resize() { fit(r, cam, canvas.parentElement, small.matches ? 1.25 : 1.5); },
    /* get a plate ready in this graphics context (shaders, textures) before it is packed, so its first frame never stalls */
    async warm(m) { if (m.userData.bagReady) return; inside.add(m); try { await (r.compileAsync ? r.compileAsync(scene, cam) : r.compile(scene, cam)); } catch (e) {} finally { inside.remove(m); }
      const tx = new Set(); m.traverse(o => { if (o.isMesh) for (const mt of [].concat(o.material)) for (const k in mt) { const v = mt[k]; if (v && v.isTexture) tx.add(v); } });
      for (const t of tx) { await idle(); r.initTexture(t); }
      await idle(); inside.add(m); try { r.render(scene, cam); } finally { inside.remove(m); } m.userData.bagReady = true; },
    start() { if (state.run) return; state.run = true; state.last = 0; requestAnimationFrame(frame); },
    stop() { state.run = false; },
    reset(sealed) { clearInside(); st.fold = st.roll = sealed ? 1 : 0; state.stick = sealed ? 1 : 0; state.press = 0; state.squash = state.vel = 0; pose(0); },
    /* the open top on screen, where the cards go in */
    mouth() { const v = new THREE.Vector3(CX, Y1, CZ); bag.updateMatrixWorld(); v.applyMatrix4(top.matrixWorld).project(cam); const el = canvas.getBoundingClientRect(); return { x: (v.x * .5 + .5) * el.width, y: (-v.y * .5 + .5) * el.height }; },
    /* a card has gone in */
    take() { state.vel += .4; },
    fill,
    async seal() {
      await tween(st, 'fold', 1, 700);
      await tween(st, 'roll', 1, 1500);
      await tween(state, 'press', 1, 220, lin); await tween(state, 'press', 0, 200, lin); state.vel += .55;
      await tween(state, 'stick', 1, 1150, lin); state.vel += .25; inside.visible = false;
    },
    async unseal() { await tween(state, 'stick', 0, 600, lin); await tween(st, 'roll', 0, 1000); await tween(st, 'fold', 0, 500); },
  };
}
