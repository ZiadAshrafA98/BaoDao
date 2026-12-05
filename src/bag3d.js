/* The delivery bag, after docs/refs/bag-front.jpg: crumpled kraft paper, 饱到 and Bao Dao printed
   on the front, the top folded over toward the front and held by the round 饱到 sticker.
   The bag prints a phone number in real life; the site shows only the WhatsApp number, so the 3D
   bag carries the brand alone. One small scene that only renders while the finale is open. */
import * as THREE from 'three';
import {stageScene,renderer,fit,rng} from './kit3d.js';

const W = 1.5, H = 1.8, Dp = .85, FL = 1.05; /* body width, height, depth; flap length */
const KRAFT = '#c49a62';

function kraft(w, h, print, seed) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), R = rng(seed);
  x.fillStyle = KRAFT; x.fillRect(0, 0, w, h);
  /* crumple: broad light and dark blotches, then creases as light/dark line pairs */
  for (let i = 0; i < 46; i++) {
    const gx = R() * w, gy = R() * h, r = 50 + R() * 230, g = x.createRadialGradient(gx, gy, 0, gx, gy, r), l = R() < .5;
    g.addColorStop(0, l ? 'rgba(255,236,200,.2)' : 'rgba(80,48,16,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  }
  for (let i = 0; i < 30; i++) {
    const x0 = R() * w, y0 = R() * h, a = R() * Math.PI, len = 60 + R() * 260, dx = Math.cos(a) * len, dy = Math.sin(a) * len;
    x.lineWidth = 2 + R() * 3; x.strokeStyle = 'rgba(255,240,215,.22)'; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + dx, y0 + dy); x.stroke();
    x.strokeStyle = 'rgba(70,40,12,.18)'; x.beginPath(); x.moveTo(x0 + 3, y0 + 3); x.lineTo(x0 + dx + 3, y0 + dy + 3); x.stroke();
  }
  /* paper fibre */
  for (let i = 0; i < 2600; i++) { x.strokeStyle = R() < .5 ? 'rgba(255,245,225,.07)' : 'rgba(60,35,10,.07)'; x.lineWidth = 1; const fx = R() * w, fy = R() * h; x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + (R() - .5) * 14, fy + (R() - .5) * 14); x.stroke(); }
  if (print) {
    x.fillStyle = '#1b1714'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.font = `400 ${w * .34}px "Zhi Mang Xing"`; x.fillText('饱到', w / 2, h * .52);
    x.font = `600 ${w * .075}px Onest`; x.fillText('Bao', w / 2, h * .64); x.fillText('Dao', w / 2, h * .715);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function stickerTex() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI * 2); x.fillStyle = '#f4f1ea'; x.fill();
  x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 26, 0, Math.PI * 2); x.fillStyle = '#141212'; x.fill();
  /* the red cloud curls along the lower edge */
  x.strokeStyle = '#c8202a'; x.lineWidth = 18; x.lineCap = 'round';
  for (const [cx, r] of [[S * .36, 46], [S * .56, 58], [S * .74, 40]]) { x.beginPath(); x.arc(cx, S * .76, r, Math.PI * 1.05, Math.PI * 1.95); x.stroke(); }
  x.fillStyle = '#f4f1ea'; x.textAlign = 'center'; x.font = `400 ${S * .36}px "Zhi Mang Xing"`; x.fillText('饱到', S / 2, S * .56);
  x.fillStyle = '#e8b04a'; x.font = `600 ${S * .07}px Onest`; x.fillText('Bao Dao', S / 2, S * .67);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* soft crumple on a plane or box, from its rest position */
function crumple(g, amt, seed) {
  const p = g.attributes.position, s = seed || 1;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * 7 + y * 5 + s) * Math.sin(y * 9 - z * 6 + s * 2) * .6 + Math.sin(x * 19 + y * 15 - s) * .25 + Math.sin(y * 31 + z * 23) * .15;
    p.setXYZ(i, x + n * amt * Math.sign(x || 1) * .5, y, z + n * amt);
  }
  g.computeVertexNormals(); return g;
}

export function createBag(canvas) {
  const scene = stageScene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 50);
  cam.position.set(0, 1.9, 6.4); cam.lookAt(0, .95, 0);
  cam.userData = { base: cam.position.clone(), target: new THREE.Vector3(0, .95, 0), minAspect: .9 };
  const r = renderer(canvas, scene, cam);
  const bag = new THREE.Group(); scene.add(bag);

  const side = new THREE.MeshPhysicalMaterial({ map: kraft(512, 512, false, 3), color: '#ffd6a0', roughness: .85, sheen: .1, sheenColor: new THREE.Color('#fff1d6'), side: THREE.DoubleSide, envMapIntensity: .5 });
  const front = new THREE.MeshPhysicalMaterial({ map: kraft(1024, 1024, true, 5), color: '#ffd6a0', roughness: .85, sheen: .1, sheenColor: new THREE.Color('#fff1d6'), side: THREE.DoubleSide, envMapIntensity: .5 });
  const none = new THREE.MeshBasicMaterial({ visible: false });
  /* the body: an open-topped box, bellied a little in the middle and crumpled */
  const bg = new THREE.BoxGeometry(W, H, Dp, 16, 20, 10);
  { const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / (H / 2), k = 1 + .05 * (1 - y * y); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (1 + .1 * (1 - y * y))); } }
  crumple(bg, .025, 2);
  const body = new THREE.Mesh(bg, [side, side, none, side, front, side]); body.position.y = H / 2; body.castShadow = body.receiveShadow = true; bag.add(body);
  /* the top folds twice, like the real bag: the back wall's top lies flat across the opening
     (hinge A at the back top edge), then its end folds down over the front (hinge B), where
     the sticker holds it across the crease. */
  const LA = Dp * 1.08, LB = .46;
  const pivot = new THREE.Group(); pivot.position.set(0, H, -Dp / 2 * 1.02); bag.add(pivot);
  const flap = new THREE.Mesh(crumple(new THREE.PlaneGeometry(W * 1.03, LA, 16, 8).translate(0, LA / 2, 0), .02, 7), side); flap.castShadow = flap.receiveShadow = true; pivot.add(flap);
  const hingeB = new THREE.Group(); hingeB.position.y = LA; pivot.add(hingeB);
  const flapB = new THREE.Mesh(crumple(new THREE.PlaneGeometry(W * 1.03, LB, 16, 4).translate(0, LB / 2, 0), .015, 11), side); flapB.castShadow = flapB.receiveShadow = true; hingeB.add(flapB);
  /* a short front lip that tucks in under the fold */
  const lip = new THREE.Mesh(crumple(new THREE.PlaneGeometry(W * 1.03, .22, 12, 3).translate(0, .11, 0), .015, 9), side);
  lip.position.set(0, H, Dp / 2 * 1.04); bag.add(lip);
  /* the sticker on the outer face of the folded-down end, which faces the camera once folded */
  const sticker = new THREE.Mesh(new THREE.CircleGeometry(.24, 48), new THREE.MeshPhysicalMaterial({ map: stickerTex(), roughness: .35, clearcoat: .6, envMapIntensity: .6 }));
  sticker.position.set(0, LB * .42, -.035); sticker.rotation.set(0, Math.PI, Math.PI); sticker.scale.setScalar(.001); hingeB.add(sticker);

  const state = { fold: 0, stick: 0, rot: -.35, run: false, last: 0, sway: 0 };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const back = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  function pose() {
    const f = state.fold;
    pivot.rotation.x = ease(Math.min(1, f * 1.5)) * Math.PI * .5;
    hingeB.rotation.x = ease(Math.max(0, (f - .45) / .55)) * Math.PI * .5;
    lip.rotation.x = -ease(Math.min(1, f * 1.8)) * .5;
    sticker.scale.setScalar(Math.max(.001, state.stick > 0 ? back(Math.min(1, state.stick)) : .001));
    bag.rotation.y = state.rot + Math.sin(state.sway) * .05;
  }
  function frame(now) {
    if (!state.run) return;
    const dt = Math.min(.05, (now - (state.last || now)) / 1000); state.last = now;
    state.sway += dt * .8; pose(); r.draw(); requestAnimationFrame(frame);
  }
  const tween = (key, to, ms) => new Promise(done => {
    const from = state[key], t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / ms); state[key] = from + (to - from) * k; if (k < 1) requestAnimationFrame(step); else done(); };
    requestAnimationFrame(step);
  });
  return {
    resize() { fit(r, cam, canvas.parentElement); },
    start() { if (state.run) return; state.run = true; state.last = 0; requestAnimationFrame(frame); },
    stop() { state.run = false; },
    reset(sealed) { state.fold = sealed ? 1 : 0; state.stick = sealed ? 1 : 0; pose(); },
    /* where the opening is on screen, for the cards dropping in */
    mouth() { const v = new THREE.Vector3(0, H, 0); bag.updateMatrixWorld(); v.applyMatrix4(bag.matrixWorld).project(cam); const el = canvas.getBoundingClientRect(); return { x: (v.x * .5 + .5) * el.width, y: (-v.y * .5 + .5) * el.height }; },
    async seal() { await tween('fold', 1, 620); await tween('stick', 1, 420); },
    async unseal() { await tween('stick', 0, 220); await tween('fold', 0, 520); },
  };
}
