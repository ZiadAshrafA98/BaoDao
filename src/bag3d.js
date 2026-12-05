/* The delivery bag in the order finale, from the owner's model, textured in Blender
   (tools/blender/bag.py -> public/models/bag.glb): a squared kraft bag with its top rolled over.
   It comes closed, so the packing is told by the bag itself: it gives a little as each order card
   drops into its top, presses down once everything is in, and the 饱到 sticker slaps onto the
   front of the fold. 饱到 / Bao Dao are printed here, in the browser where the brush font lives,
   onto the "Print" layer that follows the paper's crumples. The site shows only the WhatsApp
   number, so the bag carries the brand alone. Renders only while the finale is open. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {stageScene,renderer,fit} from './kit3d.js';

const state0 = { H: 2.3 };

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

export async function createBag(canvas, base) {
  const scene = stageScene(), cam = new THREE.PerspectiveCamera(27, 1, .1, 50);
  cam.position.set(1.9, 2.0, 6.4); cam.lookAt(0, 1.12, 0);
  cam.userData = { base: cam.position.clone(), target: new THREE.Vector3(0, 1.12, 0), minAspect: .95 };
  const r = renderer(canvas, scene, cam);
  const draco = new DRACOLoader(); draco.setDecoderPath(base + 'draco/');
  const gl = new GLTFLoader(); gl.setDRACOLoader(draco);
  const gltf = await gl.loadAsync(base + 'models/bag.glb'); draco.dispose();
  /* a pivot at the base, so the bag squashes against the ground rather than about its middle */
  const pivot = new THREE.Group(); scene.add(pivot); const bag = gltf.scene; pivot.add(bag);
  /* stand the bag on the ground, centred, and frame the camera on its real size */
  const box = new THREE.Box3().setFromObject(bag), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  bag.position.set(-mid.x, -box.min.y, -mid.z);
  const H = size.y, dist = H * 1.45 / 2 / Math.tan(THREE.MathUtils.degToRad(13.5)), dir = new THREE.Vector3(1.9, .9, 6.4).normalize();
  cam.userData.target.set(0, H * .5, 0); cam.userData.base.copy(dir.multiplyScalar(dist)).add(cam.userData.target);
  cam.position.copy(cam.userData.base); cam.lookAt(cam.userData.target); state0.H = H;
  const body = bag.getObjectByName('Bag'), print = bag.getObjectByName('Print'), anchor = bag.getObjectByName('StickerAnchor');
  body.castShadow = body.receiveShadow = true; body.material.envMapIntensity = .4; body.material.side = THREE.DoubleSide;
  print.material = new THREE.MeshStandardMaterial({ map: printTex(), transparent: true, roughness: .9, envMapIntensity: .3, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  print.receiveShadow = true;

  const sticker = new THREE.Mesh(new THREE.CircleGeometry(.19, 48), new THREE.MeshPhysicalMaterial({ map: stickerTex(), roughness: .4, clearcoat: .5, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -4 }));
  /* the sticker goes on the front of the rolled top: found by casting a ray at the bag from the front,
     so it sits on the paper's real surface and faces out, whatever the model's own anchor says */
  if (anchor) anchor.visible = false;
  pivot.updateMatrixWorld(true);
  const hold = new THREE.Object3D(); pivot.add(hold);
  const hit = new THREE.Raycaster(new THREE.Vector3(0, H * .84, 5), new THREE.Vector3(0, 0, -1)).intersectObject(body, true)[0];
  if (hit) {
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); if (n.z < 0) n.negate();
    hold.position.copy(hit.point); hold.lookAt(hit.point.clone().add(n));
  } else hold.position.set(0, H * .84, size.z / 2);
  hold.add(sticker); sticker.position.z = .012; sticker.scale.setScalar(.001);

  const state = { run: false, last: 0, sway: 0, squash: 0, vel: 0, stick: 0, press: 0 };
  const back = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  function pose(dt) {
    /* the give: a damped spring, kicked by each card landing and by the press */
    state.vel += (-state.squash * 260 - state.vel * 16) * dt; state.squash += state.vel * dt;
    const q = state.squash + state.press * .05;
    pivot.scale.set(1 + q * .5, 1 - q, 1 + q * .5);
    const k = Math.min(1, state.stick);
    sticker.scale.setScalar(state.stick > 0 ? Math.max(.001, back(k)) : .001);
    sticker.rotation.z = (1 - k) * .5;
    pivot.rotation.y = -.32 + Math.sin(state.sway) * .05;
  }
  function frame(now) {
    if (!state.run) return;
    const dt = Math.min(.05, (now - (state.last || now)) / 1000); state.last = now;
    state.sway += dt * .6; pose(dt); r.draw(); requestAnimationFrame(frame);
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
    reset(sealed) { state.stick = sealed ? 1 : 0; state.press = 0; state.squash = state.vel = 0; pose(0); },
    /* the top of the bag on screen, where the cards go in */
    mouth() { const v = new THREE.Vector3(0, state0.H * .9, 0); pivot.updateMatrixWorld(); v.applyMatrix4(pivot.matrixWorld).project(cam); const el = canvas.getBoundingClientRect(); return { x: (v.x * .5 + .5) * el.width, y: (-v.y * .5 + .5) * el.height }; },
    /* a card has landed */
    take() { state.vel += 1.1; },
    async seal() { await tween('press', 1, 260); await tween('press', 0, 220); state.vel += 1.4; await tween('stick', 1, 520); },
    async unseal() { await tween('stick', 0, 240); },
  };
}
