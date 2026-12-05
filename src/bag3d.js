/* The delivery bag in the order finale. The model is built in Blender (tools/blender/bag.py):
   a crumpled kraft bag whose top closes through three shape keys, Flatten, Fold and Sealed,
   played here in turn so the bag folds shut rather than snapping. 饱到 and Bao Dao are printed
   onto the front of its baked paper texture here, in the browser, where the brush font lives.
   The site shows only the WhatsApp number, so the bag carries the brand alone.
   One small scene that renders only while the finale is open. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {stageScene,renderer,fit} from './kit3d.js';

/* the bag's proportions in bag.py: the front wall is the first W/PERIM of the texture's width */
const W = 1.5, D = .9, H = 1.7, T = .62, PERIM = 2 * (W + D), TALL = H + T;

function printed(img) {
  const S = img.width, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.drawImage(img, 0, 0, S, S);
  const fw = S * W / PERIM, cx = fw / 2, at = z => (1 - z / TALL) * S;
  x.fillStyle = '#1b1714'; x.globalAlpha = .9; x.textAlign = 'center';
  x.font = `400 ${fw * .36}px "Zhi Mang Xing"`; x.fillText('饱到', cx, at(1.02));
  x.font = `600 ${fw * .085}px Onest`; x.fillText('Bao', cx, at(.8)); x.fillText('Dao', cx, at(.68));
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

export async function createBag(canvas, base) {
  const scene = stageScene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 50);
  cam.position.set(2.1, 2.1, 6.6); cam.lookAt(0, 1.12, 0);
  cam.userData = { base: cam.position.clone(), target: new THREE.Vector3(0, 1.12, 0), minAspect: .95 };
  const r = renderer(canvas, scene, cam);
  const gltf = await new GLTFLoader().loadAsync(base + 'models/bag.glb');
  const bag = gltf.scene; scene.add(bag);
  const body = bag.getObjectByName('Body'), top = bag.getObjectByName('Top'), anchor = bag.getObjectByName('StickerAnchor');
  const paper = body.material; paper.map = printed(paper.map.image); paper.envMapIntensity = .45; paper.side = THREE.DoubleSide; paper.needsUpdate = true;
  top.material = paper;
  for (const m of [body, top]) { m.castShadow = m.receiveShadow = true; }
  const K = top.morphTargetDictionary, inf = top.morphTargetInfluences;

  const sticker = new THREE.Mesh(new THREE.CircleGeometry(.2, 48), new THREE.MeshPhysicalMaterial({ map: stickerTex(), roughness: .35, clearcoat: .6, envMapIntensity: .6, polygonOffset: true, polygonOffsetFactor: -4 }));
  bag.updateMatrixWorld(); anchor.getWorldPosition(sticker.position); sticker.position.z += .03; sticker.scale.setScalar(.001); bag.add(sticker);

  const state = { fold: 0, stick: 0, run: false, last: 0, sway: 0 };
  const e = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const back = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  /* the fold plays as three moves: the top flattens, folds once over the front, then again */
  function pose() {
    const f = state.fold, a = e(Math.min(1, f / .34)), b = e(Math.min(1, Math.max(0, (f - .34) / .33))), c = e(Math.max(0, (f - .67) / .33));
    inf[K.Flatten] = a * (1 - b); inf[K.Fold] = b * (1 - c); inf[K.Sealed] = c;
    sticker.scale.setScalar(state.stick > 0 ? Math.max(.001, back(Math.min(1, state.stick))) : .001);
    bag.rotation.y = -.25 + Math.sin(state.sway) * .05;
  }
  function frame(now) {
    if (!state.run) return;
    const dt = Math.min(.05, (now - (state.last || now)) / 1000); state.last = now;
    state.sway += dt * .7; pose(); r.draw(); requestAnimationFrame(frame);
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
    /* the opening on screen, for the dish cards dropping in */
    mouth() { const v = new THREE.Vector3(0, TALL, 0); bag.updateMatrixWorld(); v.applyMatrix4(bag.matrixWorld).project(cam); const el = canvas.getBoundingClientRect(); return { x: (v.x * .5 + .5) * el.width, y: (-v.y * .5 + .5) * el.height }; },
    async seal() { await tween('fold', 1, 1100); await tween('stick', 1, 420); },
    async unseal() { await tween('stick', 0, 220); await tween('fold', 0, 800); },
  };
}
