/* The delivery bag in the order finale (tools/blender/bag.py -> public/models/bag.glb): the body of the
   owner's kraft bag with a new paper sleeve, "Top", standing open above it. The order drops in through the
   open top; then the sleeve's sides fold in, its walls flatten together and it rolls down toward the front
   into a tight roll, and the 饱到 sticker wraps onto the roll. Edit order runs it back open.
   The sleeve is moved here, vertex by vertex, from its open rest shape: fold (0..1), then roll (0..1).
   饱到 / Bao Dao are printed in the browser (where the brush font lives) onto the "Print" layer.
   The site shows only the WhatsApp number, so the bag carries the brand alone. Renders only while open. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {stageScene,renderer,fit} from './kit3d.js';

function printTex() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  /* the Print layer's UV is the front wall, left to right and bottom (v=0) to top, flipped for glTF */
  const at = v => (1 - v) * S;
  x.fillStyle = '#1b1714'; x.textAlign = 'center';
  x.font = `400 ${S * .3}px "Zhi Mang Xing"`; x.fillText('饱到', S / 2, at(.5));
  x.font = `600 ${S * .07}px Onest`; x.fillText('Bao', S / 2, at(.37)); x.fillText('Dao', S / 2, at(.3));
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function stickerTex() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI * 2); x.fillStyle = '#f4f1ea'; x.fill();
  x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 24, 0, Math.PI * 2); x.fillStyle = '#141212'; x.fill();
  x.strokeStyle = '#c8202a'; x.lineWidth = 16; x.lineCap = 'round';
  for (const [cx, r] of [[S * .36, 44], [S * .56, 56], [S * .74, 38]]) { x.beginPath(); x.arc(cx, S * .78, r, Math.PI * 1.05, Math.PI * 1.95); x.stroke(); }
  x.fillStyle = '#f4f1ea'; x.textAlign = 'center'; x.font = `400 ${S * .36}px "Zhi Mang Xing"`; x.fillText('饱到', S / 2, S * .56);
  x.fillStyle = '#e8b04a'; x.font = `600 ${S * .07}px Onest`; x.fillText('Bao Dao', S / 2, S * .67);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const clamp = v => Math.max(0, Math.min(1, v)), smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const inOut = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;

export async function createBag(canvas, base) {
  const scene = stageScene(), cam = new THREE.PerspectiveCamera(27, 1, .1, 60);
  const r = renderer(canvas, scene, cam);
  const draco = new DRACOLoader(); draco.setDecoderPath(base + 'draco/');
  const gl = new GLTFLoader(); gl.setDRACOLoader(draco);
  const gltf = await gl.loadAsync(base + 'models/bag.glb'); draco.dispose();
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
    for (let i = 0; i < p.count; i++) p.setY(i, lo + (p.getY(i) - lo) * .5); p.needsUpdate = true; top.geometry.computeBoundingBox(); top.geometry.computeBoundingSphere(); }

  /* stand it on the ground, centred; frame the camera on the open bag, a little from above to see in */
  const box = new THREE.Box3().setFromObject(bag), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  bag.position.set(-mid.x, -box.min.y, -mid.z);
  const H = size.y, target = new THREE.Vector3(0, H * .46, 0);
  const dist = H * 1.42 / 2 / Math.tan(THREE.MathUtils.degToRad(13.5)), dir = new THREE.Vector3(1.6, 2.1, 6.4).normalize();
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
  const tmp = [0, 0, 0];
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

  /* the sticker: a disc bent around the front of the finished roll */
  const SR = .16, sg = new THREE.PlaneGeometry(SR * 2, SR * 2, 16, 16), sp = sg.attributes.position;
  const RS = R0 + .02, cY = L - LMAX + Y0, cZ = PLANE + R0 + CZ;
  for (let i = 0; i < sp.count; i++) {
    const u = sp.getX(i), phi = sp.getY(i) / RS;
    sp.setXYZ(i, u, Math.sin(phi) * RS, Math.cos(phi) * RS - RS);
  }
  sg.computeVertexNormals();
  const sticker = new THREE.Mesh(sg, new THREE.MeshPhysicalMaterial({ map: stickerTex(), transparent: true, alphaTest: .5, roughness: .4, clearcoat: .5, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -4 }));
  /* held at its own centre on the roll's face, so it grows from there */
  const hold = new THREE.Group(); hold.position.set(CX, cY, cZ + RS); hold.add(sticker); top.add(hold); hold.scale.setScalar(.001);

  const state = { run: false, last: 0, sway: 0, squash: 0, vel: 0, stick: 0, press: 0 };
  const back = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  function pose(dt) {
    /* the give: a damped spring, kicked by each card landing and by the press */
    state.vel += (-state.squash * 260 - state.vel * 16) * dt; state.squash += state.vel * dt;
    const q = state.squash + state.press * .05;
    pivot.scale.set(1 + q * .5, 1 - q, 1 + q * .5);
    const k = clamp(state.stick);
    hold.scale.setScalar(state.stick > 0 ? Math.max(.001, back(k)) : .001); hold.rotation.z = (1 - k) * .5;
    pivot.rotation.y = -.3 + Math.sin(state.sway) * .05;
    shape();
  }
  function frame(now) {
    if (!state.run) return;
    const dt = Math.min(.05, (now - (state.last || now)) / 1000); state.last = now;
    state.sway += dt * .6; pose(dt); r.draw(); requestAnimationFrame(frame);
  }
  const tween = (obj, key, to, ms, ease = inOut) => new Promise(done => {
    const from = obj[key], t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / ms); obj[key] = from + (to - from) * ease(k); if (k < 1) requestAnimationFrame(step); else done(); };
    requestAnimationFrame(step);
  });
  const lin = k => k;
  shape();
  /* prepare the shaders and upload the paper textures now (this runs in the background, ahead of Pack my order) */
  try { r.compile(scene, cam); for (const m of [body, top, print]) for (const k of ['map', 'normalMap', 'roughnessMap']) if (m.material[k]) r.initTexture(m.material[k]); } catch (e) {}
  return {
    resize() { fit(r, cam, canvas.parentElement); },
    start() { if (state.run) return; state.run = true; state.last = 0; requestAnimationFrame(frame); },
    stop() { state.run = false; },
    reset(sealed) { st.fold = st.roll = sealed ? 1 : 0; state.stick = sealed ? 1 : 0; state.press = 0; state.squash = state.vel = 0; pose(0); },
    /* the open top on screen, where the cards go in */
    mouth() { const v = new THREE.Vector3(CX, Y1, CZ); bag.updateMatrixWorld(); v.applyMatrix4(top.matrixWorld).project(cam); const el = canvas.getBoundingClientRect(); return { x: (v.x * .5 + .5) * el.width, y: (-v.y * .5 + .5) * el.height }; },
    /* a card has gone in */
    take() { state.vel += .9; },
    async seal() {
      await tween(st, 'fold', 1, 700);
      await tween(st, 'roll', 1, 1500);
      await tween(state, 'press', 1, 220, lin); await tween(state, 'press', 0, 200, lin); state.vel += 1.2;
      await tween(state, 'stick', 1, 520, lin);
    },
    async unseal() { await tween(state, 'stick', 0, 220, lin); await tween(st, 'roll', 0, 1000); await tween(st, 'fold', 0, 500); },
  };
}
