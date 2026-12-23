import * as THREE from 'three';
import {build,buildAsync,setGate,stageScene,renderer,fit,preload,shadowSpan,coreSteps,coreNow} from './kit3d.js';
import {tick,blurSwap,seg,stagger,openWin,closeWin,wireWin,collapse,still} from './motion.js';
import {createBag} from './bag3d.js';
import {scrollToTarget} from './smooth.js';
import {ZH} from './zhpaths.js';
import {mountSearch} from './search.js';
import {areaHint,wireArea} from './areas.js';
import '@fontsource/onest/400.css';import '@fontsource/onest/500.css';import '@fontsource/onest/600.css';import '@fontsource/onest/700.css';import './fonts/zh.css';
import './style.css';

/* Kitchen WhatsApp, international format, digits only. The only number the site shows. */
const WHATSAPP = '201032800465';
const WA_SHOWN = '+20 10 3280 0465';
/* site root as a full address, so photos and models still load after the address changes to a dish link like /BaoDao/dish/kung-pao-chicken/ */
const B=new URL(import.meta.env.BASE_URL,document.baseURI).href;
/* the tab's icon keeps its full address too, or it is looked for under /dish/<name>/ once a dish is open */
document.querySelectorAll('link[rel*=icon]').forEach(l=>{l.href=l.href});
/* a dish's choices: the first is the default, `fee` is added to the price */
const RICE=[{k:'rice',l:'Steamed rice'},{k:'noodles',l:'Noodles',fee:20}];
const ALG={peanuts:'Peanuts',soy:'Soy',gluten:'Wheat (gluten)',egg:'Egg',sesame:'Sesame'};
const D = [
{id:'yuxiang',en:'Yuxiang Chicken',zh:'鱼香鸡丝',price:310,opts:RICE,meat:'Chicken 200 g',rec:true,spice:2,model:1,
hook:'Shredded chicken, wood ear and peppers in a sweet, sour and spicy garlic sauce.',
desc:'Shredded chicken stir-fried with bell peppers, wood ear mushrooms, garlic and ginger in a sweet, sour and spicy yuxiang sauce.',n:[770,68,72,21],al:['soy','gluten']},
{id:'sweetsour',en:'Sweet & Sour Chicken',zh:'糖醋鸡块',price:229,opts:RICE,meat:'Chicken 170 g',rec:true,spice:0,model:1,
hook:'Crispy chicken with pineapple and peppers in a glossy sweet and sour glaze.',
desc:'Golden, crispy chicken pieces with pineapple, bell peppers and onions in a bright sweet and sour sauce.',n:[870,46,117,24],al:['soy','gluten','egg','sesame']},
{id:'kungpao',en:'Kung Pao Chicken',zh:'宫保鸡丁',price:179,opts:RICE,meat:'Chicken 170 g',rec:false,spice:2,model:1,
hook:'Diced chicken, roasted peanuts and dried chilies in a savoury Sichuan sauce.',
desc:'Diced chicken stir-fried with crunchy peanuts, dried chilies and scallions in a savory, spicy Sichuan-style sauce.',n:[805,64,70,29],al:['peanuts','soy','gluten']},
{id:'lomein',en:'Chicken Lo Mein',zh:'鸡肉捞面',price:199,meat:'Chicken 100 g',rec:false,spice:0,model:1,
hook:'Soft egg noodles tossed with chicken and vegetables in a soy sauce.',
desc:'Soft egg noodles tossed with tender chicken and fresh vegetables in a savory soy-based sauce.',n:[665,45,77,19],al:['egg','soy','gluten']},
{id:'hotcracker',en:'Bao Dao Hotcracker',zh:'饱到香辣脆鸡面',price:270,meat:'Chicken 100 g',rec:false,spice:3,model:1,
hook:'Crispy chicken on stir-fried noodles with a fiery sweet chili kick.',
desc:'Crispy chicken and stir-fried noodles with fresh vegetables, tossed in a bold sweet and spicy sauce with a fiery chili kick.',n:[870,37,112,31],al:['egg','soy','gluten']},
{id:'beijing',en:'Beijing Beef',zh:'北京牛肉',price:379,opts:RICE,meat:'Beef 200 g',rec:false,spice:1,model:1,
hook:'Crispy beef strips with onions and peppers in a sweet, tangy glaze.',
desc:'Crispy beef strips tossed with onions and bell peppers in a sweet, tangy, mildly spicy sauce.',n:[975,52,120,30],al:['soy','gluten','egg','sesame']},
/* price confirmed by the owner, same for both fillings; nutrition is an estimate like the rest */
{id:'dumplings',en:'Dumplings, 10 pieces',zh:'锅贴',price:190,opts:[{k:'chicken',l:'Chicken'},{k:'meat',l:'Meat'}],meat:'Filling 150 g',rec:false,spice:0,isNew:true,model:1,
hook:'Ten pan-fried dumplings with golden, crisp bottoms. Chicken or meat.',
desc:'Ten pleated dumplings, pan-fried until the bottoms are golden and crisp. Choose a chicken or meat filling.',n:[620,32,74,20],al:['gluten','soy']}];
/* photo: the big square; th: 176 px, for anything shown small (hero circles, order rows) */
D.forEach(d=>{d.photo=B+'photos/'+d.id+'-square.webp';d.th=B+'photos/'+d.id+'-th.webp'});
const byId=Object.fromEntries(D.map(d=>[d.id,d]));
/* a dish's link name, e.g. Kung Pao Chicken -> kung-pao-chicken. vite.config.js makes the same names for the dish pages. */
const slug=en=>en.replace(/,.*$/,'').replace(/^Bao Dao /,'').toLowerCase().replace(/&/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
D.forEach(d=>d.slug=slug(d.en));const bySlug=Object.fromEntries(D.map(d=>[d.slug,d.id]));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const opt=(id,k)=>(byId[id].opts||[]).find(o=>o.k===k);
const defOpt=id=>byId[id].opts?byId[id].opts[0].k:'';

function spinner(el,o){let down=null;o.vel=0;
el.addEventListener('pointerdown',e=>{down={x:e.clientX,rot:o.rot};el.setPointerCapture(e.pointerId)});
el.addEventListener('pointermove',e=>{if(!down)return;o.rot=down.rot+(e.clientX-down.x)*.012;o.vel=e.movementX*.012;o.held=true});
const up=()=>{down=null;o.held=false};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)}
let gl=true;try{const c=document.createElement('canvas');gl=!!c.getContext('webgl2')}catch(e){gl=false}

/* ---------- 3D ----------
   Each view keeps one model per dish and reuses it. They used to be rebuilt on every filter
   change and every sheet open, which grew GPU memory for as long as the tab stayed open. */
const hero={rot:-.4,id:'yuxiang',rise:0,wait:1,slide:0,dir:1,out:null};let heroR,heroS,heroCam,heroModel;
const cache={hero:{},card:{},dish:{},base:{},pack:{}};
/* a plate is built once and shared: the hero and the menu card each get a light copy (same geometry and materials)
   instead of building it again; the dish window keeps its own, since it lifts the pieces and fades their shadows */
const shared=(id,o)=>{const k=id+'|'+o,b=cache.base[k]||(cache.base[k]=build(id,o)),u=b.userData;b.userData={};const m=b.clone();b.userData=u;m.userData={top:u.top,s:u.s};return m};
const modelFor=(view,id,o='')=>cache[view][id+'|'+o]||(cache[view][id+'|'+o]=view==='dish'?build(id,o):shared(id,o));
/* the same, built in small slices between frames (see buildAsync), for everything that is not needed this instant */
/* before a plate is first drawn by a renderer: its shaders compile in the background and its textures upload one per
   idle moment, so the first frame that shows it is an ordinary frame (the GLB plate cost ~1.2s in one go otherwise) */
/* background 3D work waits for a calm moment: idle, and nothing touched, scrolled or typed in the last 600ms */
let lastIn=0;const touchIn=()=>{lastIn=performance.now()};['pointerdown','touchstart','wheel','keydown','scroll'].forEach(t=>addEventListener(t,touchIn,{passive:true,capture:true}));
/* and not while something on screen is animating (a plate sliding in, the cards moving): work started mid-animation made it stutter */
let busyTill=0;const hold=ms=>{busyTill=Math.max(busyTill,performance.now()+ms)};
const calmNow=()=>{const n=performance.now();return n-lastIn>600&&n>busyTill};setGate(calmNow);
const idleP=()=>new Promise(r=>{const f=()=>{const n=performance.now(),w=Math.max(600-(n-lastIn),busyTill-n);if(w>0)setTimeout(f,w);else (window.requestIdleCallback||setTimeout)(()=>calmNow()?r():f(),{timeout:300})};f()});
/* a plate is readied in a scene of its own that is never shown (same lights, so the same shaders): readying it inside the
   hero's or the cards' scene could let a frame be drawn with two plates in it. One material, then one texture, per step,
   then one unseen draw with shadows so their shaders exist too; each step waits for a calm moment (bg) or the next frame */
let CS=null;const nextFrame=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
async function warmGPU(m,cam,bg){if(!gl||m.userData.warm)return m;let t0=performance.now();/* when someone is waiting, several steps share a frame (up to 10 ms) */const {R:core,env}=coreNow(),wait=bg?idleP:()=>performance.now()-t0<10?Promise.resolve():nextFrame().then(()=>{t0=performance.now()});if(!CS){CS=stageScene();CS.environment=env}
const meshes=[],tx=new Set();m.traverse(o=>{if(o.isMesh)meshes.push(o);if(o.material)for(const x of [].concat(o.material))for(const k in x){const v=x[k];if(v&&v.isTexture)tx.add(v)}});
const groups=new Map();for(const o of meshes){const k=[].concat(o.material).map(x=>x.uuid).join()+(o.isInstancedMesh?'i':'');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(o)}
const vis=meshes.map(o=>o.visible),par=m.parent;
/* the plate can be put on show while it is being readied (a phone opens the dish window during the idle warm-up): from then on
   it is left alone. Before, a later step moved it into the unseen scene and never gave it back, so the window showed an empty
   stage (or a plate with pieces missing) until it was closed and opened again. Each step now takes the plate and gives it back
   within the same moment (compiling starts its shaders at once; only the wait for them is awaited), so no frame can see it gone. */
const taken=()=>m.parent!==par&&m.parent!==CS,lend=f=>{if(taken())return;CS.add(m);try{return f()}finally{meshes.forEach((o,i)=>o.visible=vis[i]);if(m.parent===CS){CS.remove(m);if(par)par.add(m)}}};
for(const t of tx){await wait();if(taken())return m;core.initTexture(t)}
for(const g of groups.values()){await wait();if(taken())return m;let job;lend(()=>{meshes.forEach(o=>o.visible=false);g.forEach(o=>o.visible=true);try{job=core.compileAsync?core.compileAsync(CS,cam):core.compile(CS,cam)}catch(e){}});try{await job}catch(e){}}
await wait();if(taken())return m;lend(()=>{try{core.shadowMap.needsUpdate=true;core.render(CS,cam)}catch(e){}});
m.userData.warm=true;return m}
const prep=(r,scene,cam,m)=>r?warmGPU(m,cam,true):m;
let modelGen=0;async function modelForAsync(view,id,o='',bg=false,slice=6){const k=id+'|'+o,g=modelGen;if(cache[view][k])return cache[view][k];
if(view!=='dish'&&cache.base[k])return cache[view][k]=shared(id,o);
const m=await buildAsync(id,o,slice,bg);if(g!==modelGen)return modelForAsync(view,id,o);if(cache[view][k])return cache[view][k];
if(view==='dish')return cache.dish[k]=m;if(!cache.base[k])cache.base[k]=m;return cache[view][k]=shared(id,o)}
/* a plate not built yet (tapped in the first seconds) is built and readied on the graphics card first, then slides in:
   building it inside the tap stalled the frame and the plate popped in mid-slide */
let heroWant=null;
/* a tapped plate is built in 12 ms slices (the visitor is waiting for it; nothing else is moving) */
const heroP={};function readyHero(id){return heroP[id]||(heroP[id]=modelForAsync('hero',id,'',false,12).then(m=>warmGPU(m,heroCam,false)).finally(()=>delete heroP[id]))}
const heroLd=id=>document.querySelectorAll('#picker button').forEach(b=>b.classList.toggle('ld',b.dataset.id===id));
function setHero(id){hold(1700);if(gl&&!cache.hero[id+'|']&&!cache.base[id+'|']){heroWant=id;document.querySelectorAll('#picker button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===id));heroLd(id);
readyHero(id).then(()=>{if(heroWant===id){heroWant=null;setHero(id)}},()=>{if(heroWant===id){heroWant=null;heroLd(null)}});return}heroWant=null;heroLd(null);const same=id===hero.id,dir=heroModel&&!same?(D.findIndex(d=>d.id===id)>D.findIndex(d=>d.id===hero.id)?1:-1):0;setPick(id,dir);hero.id=id;
if(!gl){const im=document.querySelector('#heroStage img');if(im)im.src=byId[id].photo;return}const next=modelFor('hero',id);if(next===heroModel)return;
/* the first plate rises from below; picking another slides the old one out to the side and the new one in from the other; a reloaded model just takes its place */
if(heroModel&&dir){if(hero.out&&hero.out!==next)heroS.remove(hero.out);hero.out=heroModel;hero.dir=dir;hero.slide=1}else{if(heroModel)heroS.remove(heroModel);if(!heroModel)hero.rise=1}
heroModel=next;heroModel.position.x=0;/* the bowl is taller and narrower than the plates, so it read as sitting higher: bring it a little forward to line up */heroModel.position.z=id==='hotcracker'?.5:0;heroS.add(heroModel)}
/* the hero's words: Chinese name, English name, description, then the price. Each has a fixed one-line (or two-line) box,
   so nothing reflows. On a change the old words slide out toward the leaving plate and the new ones in with the new plate;
   the new words are only put in while hidden, so they are never seen before their entrance */
/* the Chinese name is drawn from the brush font's own outlines: on a change it is written stroke by stroke, the way the
   饱到 of the intro is, then the ink fills in */
function zhSvg(t){const cs=[...t];if(!cs.every(c=>ZH[c]))return null;const adv=930;
return '<svg viewBox="-20 -880 '+(cs.length*adv+40)+' 980" aria-hidden="true">'+cs.map((c,i)=>'<g transform="translate('+i*adv+' 0) scale(1 -1)">'+ZH[c].c.map(d=>'<path class="zs" pathLength="1" d="'+d+'"/>').join('')+'<path class="zf" d="'+ZH[c].c.join('')+'"/></g>').join('')+'</svg>'}
function writeZh(el,t,anim){const sv=zhSvg(t);if(!sv){el.textContent=t;return}el.innerHTML='<span class="vh">'+esc(t)+'</span>'+sv;if(!anim||still)return;
const gs=[...el.querySelectorAll('svg g')],st=gs.flatMap(g=>[...g.querySelectorAll('.zs')]),n=st.length,T=Math.min(1250,320+n*70),D=Math.min(420,T*.5),step=n>1?(T-D)/(n-1):0;let k=0;
gs.forEach(g=>{const ps=[...g.querySelectorAll('.zs')];let last=0;ps.forEach(p=>{last=k*step;p.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:D,delay:last,easing:'cubic-bezier(.55,.1,.35,1)',fill:'backwards'});k++});
g.querySelector('.zf').animate([{opacity:0},{opacity:1}],{duration:380,delay:last+D*.6,easing:'ease-out',fill:'backwards'})})}
function paintPick(d,anim){writeZh($('#heroZh'),d.zh,anim);$('#heroName').textContent=d.en;$('#heroHook').textContent=d.hook;$('#heroPrice').textContent=nf(d.price)+' EGP';const tg=$('#heroTag');if(tg){tg.className='hpicks'+(d.isNew?' new':d.rec?'':' none');tg.innerHTML=d.isNew?'New':(CHEF.match(/<svg.*<\/svg>/)||[''])[0]+'Chef’s pick'}}
let pickT=0;
function setPick(id,dir){const d=byId[id];document.querySelectorAll('#picker button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===id));
const zh=$('#heroZh'),els=[$('#heroTag'),$('#heroName'),$('#heroHook'),$('#heroPrice')];if(!dir||still){paintPick(d,false);return}const t=++pickT,x=24*dir;
[zh,...els].forEach(e=>e.getAnimations().forEach(a=>a.cancel()));
/* the Chinese name does not slide: the old one fades into a soft blur, the new one is written in its place */
zh.animate([{opacity:1,filter:'blur(0)'},{opacity:0,filter:'blur(6px)'}],{duration:170,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});
els.forEach((e,i)=>{const a=e.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX('+(-x)+'px)'}],{duration:170,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});
if(i===2)a.finished.then(()=>{if(t!==pickT)return;[zh,...els].forEach(e=>e.getAnimations().forEach(a=>a.cancel()));paintPick(d,true);els.forEach((e,i)=>e.animate([{opacity:0,transform:'translateX('+x+'px)'},{opacity:1,transform:'none'}],{duration:460,delay:i*60,easing:'cubic-bezier(.2,.9,.3,1)',fill:'backwards'}))}).catch(()=>{})})}
const LITE=matchMedia('(hover: none)').matches;
/* card pictures are 1.5x their old 760x640, so a phone's full-width card (about 360px on a 3x screen) is not stretched */const CW=1140,CH=960;let cardR,cardS,cardCam;const cards=[];
let dR,dS,dCam,dModel,dish={rot:0,hold:0},explodeT=0,explodeTo=0;
/* take apart and put together: one eased 0.9 s move between the two, from wherever it is */
const ex={from:0,t0:0,ms:900};const inOut=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
function explodeTowards(to){ex.from=explodeT;ex.t0=performance.now();explodeTo=to}
const labelsEl=()=>document.getElementById('labels');
/* the scenes are cheap and made at once. The hero's renderer needs the graphics context, which is made in steps (coreSteps) */
function initGL(){
heroS=stageScene();heroCam=new THREE.PerspectiveCamera(28,1,.1,50);heroCam.position.set(0,3.3,5.2);heroCam.lookAt(0,.08,0);heroCam.userData={base:heroCam.position.clone(),target:new THREE.Vector3(0,.08,0),minAspect:1.55};
cardS=stageScene();cardCam=new THREE.PerspectiveCamera(27,CW/CH,.1,50);cardCam.position.set(0,3.5,5.5);cardCam.lookAt(0,.2,0);
dS=stageScene();dCam=new THREE.PerspectiveCamera(30,1,.1,50);dCam.userData.minAspect=1.2}
async function initHero(){heroR=renderer(document.getElementById('heroCanvas'),heroS,heroCam);spinner(document.getElementById('heroCanvas'),hero);
/* the lit and ground shaders compile in the background with a stand-in box, then one unseen draw makes the shadow's */
const w=new THREE.Mesh(new THREE.BoxGeometry(.2,.2,.2),new THREE.MeshStandardMaterial());w.castShadow=w.receiveShadow=true;heroS.add(w);
try{if(heroR.compileAsync)await heroR.compileAsync(heroS,heroCam);await nextFrame()}catch(e){}
const size=()=>{fit(heroR,heroCam,document.getElementById('heroStage'));const d=heroCam.position.distanceTo(heroCam.userData.target);shadowSpan(heroS,Math.tan(THREE.MathUtils.degToRad(heroCam.fov/2))*d*heroCam.aspect*1.2+1)};
heroR.shadowMap.needsUpdate=true;size();heroS.remove(w);w.geometry.dispose();w.material.dispose();
/* with no plate yet there is nothing to draw, and a draw would rush the textures still being worked out */
new ResizeObserver(()=>{size();if(heroModel)heroR.draw()}).observe(document.getElementById('heroStage'));await nextFrame()}
/* the menu cards' and the dish window's renderers each cost a graphics context and an environment map: they are made
   when first needed (or in an idle moment), not in the start-up block with the hero's */
function ensureCardR(){if(cardR)return;const oc=document.createElement('canvas');oc.width=CW;oc.height=CH;cardR=renderer(oc,cardS,cardCam);cardR.setPixelRatio(1);cardR.setSize(CW,CH,false)}
function ensureDR(){if(dR||!gl)return;dR=renderer(document.getElementById('dCanvas'),dS,dCam);spinner(document.getElementById('dCanvas'),dish);
new ResizeObserver(()=>fit(dR,dCam,document.getElementById('view'))).observe(document.getElementById('view'))}
const v3=new THREE.Vector3(),box3=new THREE.Box3(),camA={p:new THREE.Vector3(0,3.6,6),t:new THREE.Vector3(0,.2,0)},camB={p:new THREE.Vector3(0,3.4,7.4),t:new THREE.Vector3(0,1.3,0)};
let last=performance.now(),heroVisible=true;
/* one loop for every canvas; each part only draws when it has something to show */
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;
if(heroModel&&heroVisible&&!(dishDlg.open||cartDlg.open)){if(!hero.held){hero.rot+=reduce?0:dt*.2+hero.vel;hero.vel*=.92}heroModel.rotation.y=hero.rot;
/* a new plate glides up from below and settles, instead of popping in */
if(!hero.wait)hero.rise=Math.max(0,hero.rise-dt*1.6);const r=hero.rise*hero.rise*hero.rise;heroModel.position.y=-.55*r;heroModel.rotation.x=.12*r;/* like a carousel: the two plates are a whole view apart, so the old one leaves the frame completely as the new one comes in from outside it */if(hero.slide>0){hero.slide=Math.max(0,hero.slide-dt*1.25);const e=inOut(1-hero.slide),d=heroCam.position.distanceTo(heroCam.userData.target),w=(Math.tan(THREE.MathUtils.degToRad(heroCam.fov/2))*d*heroCam.aspect+1.9)*hero.dir;heroModel.position.x=w*(1-e);if(hero.out){hero.out.position.x=-w*e;if(!hero.slide){heroS.remove(hero.out);hero.out.position.x=0;hero.out=null}}}/* the idle spin is slow, so it draws every other frame; anything moving draws every frame */const busy=hero.rise>0||hero.slide>0||hero.held||Math.abs(hero.vel)>.0005||reduce;hero.f=(hero.f||0)+1;if(busy||hero.f%2)heroR.draw(busy||hero.f%8===1)}
if(cardR)for(const c of cards){const spin=c.hover&&!reduce&&now>(c.hold||0);if(!c.vis||c.photo||!c.model||!(c.dirty||spin))continue;c.dirty=false;if(spin)c.rot+=dt*.9;c.model.rotation.y=c.rot;cardS.add(c.model);cardR.draw();cardS.remove(c.model);
c.ctx.clearRect(0,0,CW,CH);c.ctx.drawImage(cardR.domElement,0,0);if(!c.shown){c.shown=1;c.ctx.canvas.classList.add('on')}break}
if(dishDlg.open&&dModel&&!dPhoto&&dR){const k=Math.min(1,(now-ex.t0)/ex.ms);explodeT=ex.from+(explodeTo-ex.from)*inOut(k);if(!dish.held&&now>dish.hold){dish.rot+=reduce?0:dt*.18+dish.vel;dish.vel*=.92}dModel.rotation.y=dish.rot;
const e=explodeT;for(const l of dModel.userData.layers)l.obj.position.y=l.lift*e;
/* the pieces' contact shadows stay on the plate, so they fade as the pieces lift off */for(const c of dModel.children)if(c.userData.pieceShadow){c.material.opacity=c.userData.pieceShadow*Math.max(0,1-e*5);c.visible=e<.2}
dCam.position.lerpVectors(camA.p,camB.p,e).multiplyScalar(dCam.userData.k||1);v3.lerpVectors(camA.t,camB.t,e);dCam.lookAt(v3);dish.f=(dish.f||0)+1;dR.draw(dish.held||Math.abs(dish.vel)>.0005||k<1||now<dish.hold||dish.f%6===0);placeLabels(e)}
requestAnimationFrame(loop)}
/* where the plate sits on screen: its box projected through a camera onto a canvas */
function plateRect(model,cam,el){model.updateMatrixWorld(true);box3.setFromObject(model);const r=el.getBoundingClientRect();let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
/* the plate's round foot, not the box around everything on it: a box's corners project differently through the card's camera and the window's, which left the landing a little off */const cx=(box3.min.x+box3.max.x)/2,cz=(box3.min.z+box3.max.z)/2,R=Math.max(box3.max.x-box3.min.x,box3.max.z-box3.min.z)/2;
for(let i=0;i<48;i++){const t=i/48*Math.PI*2;v3.set(cx+Math.cos(t)*R,box3.min.y,cz+Math.sin(t)*R).project(cam);const x=r.left+(v3.x*.5+.5)*r.width,y=r.top+(-v3.y*.5+.5)*r.height;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
return{left:x0,top:y0,width:x1-x0,height:y1-y0}}
/* the card's picture, placed so its plate lands exactly on the window's live plate (same size, same spot) */
/* the card's plate and the window's live plate, both on screen; the window's plate is drawn first at the same turn as the card's */function platePair(card,back){const cc=cards.find(c=>c.el===card);if(!gl||!cc||!cc.model||cc.photo||!dModel||dPhoto||!dishDlg.open)return null;fit(dR,dCam,$('#view'));const e=explodeT;dCam.position.lerpVectors(camA.p,camB.p,e).multiplyScalar(dCam.userData.k||1);const t=new THREE.Vector3().lerpVectors(camA.t,camB.t,e);dCam.lookAt(t);dCam.updateMatrixWorld();if(back){dish.hold=performance.now()+1500;dish.vel=0;cc.rot=dish.rot;cc.dirty=true;/* the card's own hover spin waits until the plate has landed, so both plates stop at the same turn */cc.hold=performance.now()+1100}else dish.rot=cc.rot;cc.model.rotation.y=cc.rot;dModel.rotation.y=dish.rot;dR.draw();const cv=card.querySelector('.media canvas');if(!cv)return null;const a=plateRect(cc.model,cardCam,cv),b=plateRect(dModel,dCam,$('#dCanvas'));return a.width&&b.width?{a,b}:null}
function plateLanding(card,mr){const cc=cards.find(c=>c.el===card);if(!gl||!cc||!cc.model||cc.photo||!dModel||dPhoto)return null;
fit(dR,dCam,$('#view'));const e=explodeT;dCam.position.lerpVectors(camA.p,camB.p,e).multiplyScalar(dCam.userData.k||1);const t=new THREE.Vector3().lerpVectors(camA.t,camB.t,e);dCam.lookAt(t);dCam.updateMatrixWorld();
cc.model.rotation.y=cc.rot;dModel.rotation.y=dish.rot;const cv=card.querySelector('.media canvas');if(!cv)return null;
const a=plateRect(cc.model,cardCam,cv),b=plateRect(dModel,dCam,$('#dCanvas'));if(!a.width||!b.width)return null;
const k=b.width/a.width,ax=a.left+a.width/2,ay=a.top+a.height/2,bx=b.left+b.width/2,by=b.top+b.height/2;return{left:bx+(mr.left-ax)*k,top:by+(mr.top-ay)*k,width:mr.width*k,height:mr.height*k}}
function placeLabels(e){const el=labelsEl(),W=el.clientWidth,H=el.clientHeight;if(e<.02){for(const lab of el.children)lab.style.opacity=0;return}dModel.updateMatrixWorld();
const LS=dModel.userData.layers,gap=Math.min(.05,.2/LS.length);LS.forEach((l,i)=>{const lab=el.children[i];if(!lab)return;const o=e>.995?1:Math.max(0,Math.min(1,(e-.45-i*gap)/.3));lab.style.opacity=o;lab.style.filter=o<.98?'blur('+((1-o)*3).toFixed(1)+'px)':'';
box3.setFromObject(l.obj);const c=box3.getCenter(v3);c.x=box3.max.x;const p=c.project(dCam);
lab.style.transform='translate('+Math.round(Math.min(W-lab.offsetWidth-8,(p.x*.5+.5)*W+14))+'px,'+Math.round((-p.y*.5+.5)*H-12)+'px)'})}

/* ---------- app ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* 1009 -> 1,009; the browser's own formatter took 40 ms to start up on a phone */const nf=n=>String(n).replace(/\B(?=(\d{3})+$)/g,',');
const egp=n=>nf(n)+' EGP';
/* the chef's tag: a small toque, drawn in the same line weight as the site's other icons */
const CHEF='<div class="rec chef"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 16.5v3.2h9v-3.2"/><path d="M7.5 16.5C5 16 3.6 14.1 4 12c.4-2.1 2.5-3.4 4.4-2.9C8.9 6.9 10.3 5.6 12 5.6s3.1 1.3 3.6 3.5c1.9-.5 4 .8 4.4 2.9.4 2.1-1 4-3.5 4.5z"/><path d="M7.5 16.5h9"/></svg>Chef recommends</div>';
/* spice: an explicit word with chili marks, never bare dots */
const CHILI='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.6 2.2c.4-.6 1.2-.7 1.6-.2.3.4.2.9-.2 1.2.9.4 1.6 1.3 1.6 2.6 0 3.6-3.9 7.9-9.6 8.2-.8 0-1.2-.9-.6-1.4 2.6-2.2 3.6-4.3 4.2-6.4.4-1.6 1.6-2.9 3.2-3.2l-.2-.8z"/></svg>';
const SPICE=['Not spicy','Mild','Medium','Hot'];
const spice=(n,big)=>n?'<span class="spice'+(big?' big':'')+'" aria-label="'+SPICE[n]+'">'+('<i class="on">'+CHILI+'</i>').repeat(n)+(big?('<i>'+CHILI+'</i>').repeat(3-n):'')+'<em>'+SPICE[n]+'</em></span>':'<span class="spice none">Not spicy</span>';
const store={get(k,f){try{return JSON.parse(localStorage.getItem(k))??f}catch(e){return f}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
/* a cart line is one dish, one choice, one note: {id, o, q, n}. Older saved carts used `base`. */
let cart=store.get('bd-cart',[]).filter(l=>byId[l.id]).map(l=>({id:l.id,o:l.o??(byId[l.id].opts?(l.base||defOpt(l.id)):''),q:l.q,n:l.n||''}));
const unit=l=>byId[l.id].price+((opt(l.id,l.o)||{}).fee||0);
const total=()=>cart.reduce((s,l)=>s+unit(l)*l.q,0),count=()=>cart.reduce((s,l)=>s+l.q,0);
const same=(l,id,o,n)=>l.id===id&&l.o===o&&l.n===n;
function addItem(id,o,q,n=''){const l=cart.find(x=>same(x,id,o,n));/* t: when the line was last added to, so the order pill's photo stack puts it in front */if(l){l.q=Math.min(20,l.q+q);l.t=Date.now()}else cart.push({id,o,q,n,t:Date.now()});save();toast(q+' × '+byId[id].en+' added');
const b=$('#count');if(!still){b.animate([{scale:1},{scale:1.28},{scale:1}],{duration:460,easing:'cubic-bezier(.34,1.56,.64,1)'});/* the bag takes it: a small dip, as if something dropped in */$('.cb-bag svg').animate([{transform:'none'},{transform:'translateY(2px) scaleY(.92)'},{transform:'none'}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'})}}
/* the phone order pill's photo stack: one small photo per plate (up to 3 per dish), the last three shown, newest in front and
   the older ones fanned behind it, one tilted each way, so the stack stays inside the pill's round end. Photos are kept by key, so on every change each slides to its new place
   instead of being redrawn; a new one drops in from above, one that falls off the back fades away */
function stackSync(){const ms=$('#mStack');if(!ms)return;const u=[];[...cart].sort((a,b)=>(a.t||0)-(b.t||0)).forEach(l=>{for(let k=0;k<Math.min(l.q,3);k++)u.push(l.id+'|'+l.o+'|'+l.n+'#'+k+'|'+l.id)});
const top=u.slice(-3).reverse(),have=new Map([...ms.children].filter(e=>!e.dataset.gone).map(e=>[e.dataset.k,e]));
top.forEach((k,i)=>{let e=have.get(k);if(!e){e=new Image();e.alt='';e.decoding='async';e.src=B+'thumbs/'+k.split('|').pop()+'.jpg';e.dataset.k=k;e.className='in';ms.append(e);requestAnimationFrame(()=>requestAnimationFrame(()=>e.classList.remove('in')))}
const f=[[0,0,0],[-14,-3,-1],[13,3,-1]][i];e.style.setProperty('--s',i);e.style.setProperty('--r',f[0]+'deg');e.style.setProperty('--dx',f[1]+'px');e.style.setProperty('--dy',f[2]+'px');e.style.zIndex=3-i;have.delete(k)});
for(const e of have.values()){e.dataset.gone=1;e.classList.add('out');setTimeout(()=>e.remove(),350)}}
/* persist, then update every number in place so it rolls instead of re-rendering */
function save(){cart=cart.filter(l=>l.q>0);store.set('bd-cart',cart);const c=count();tick($('#count'),c);const ob=$('#openCart');ob.classList.toggle('has',!!c);tick($('#cbTot'),egp(total()));ob.setAttribute('aria-label',c?'Open your order, '+c+(c===1?' item, ':' items, ')+egp(total()):'Open your order, empty');
const mb=$('#mbar');mb.classList.toggle('on',!!c);mb.inert=!c;tick($('#mbarTot'),egp(total()));blurSwap($('#mbarN'),c===1?'1 item':c+' items');stackSync();syncCards();
/* once there is an order, the finale's bag and plates get ready a few seconds later, in calm moments, so neither the order window nor packing waits on them */
if(c&&gl&&!packT)packT=setTimeout(()=>(window.__introEnd||Promise.resolve()).then(()=>{packT=0;warmPack()}),2500)}
let packT=0;
/* a manual popover: re-shown each time so it sits above whatever window is open */
let tt,th;function toast(m){const t=$('#toast');t.textContent=m;clearTimeout(tt);clearTimeout(th);try{if(t.matches(':popover-open'))t.hidePopover();t.showPopover()}catch(e){}t.classList.remove('on');void t.offsetWidth;t.classList.add('on');tt=setTimeout(()=>{t.classList.remove('on');th=setTimeout(()=>{try{t.hidePopover()}catch(e){}},400)},1900)}
/* a button that sizes to its words glides to the new width instead of snapping when the old words leave */
const mctx=document.createElement('canvas').getContext('2d');
/* the computed `font` shorthand comes back empty when a longhand can't be folded into it, so build it from its parts */
const fontOf=f=>`${f.fontStyle} ${f.fontWeight} ${f.fontSize} ${f.fontFamily}`;
function glideW(b,lab,txt){const ps=b.parentElement&&getComputedStyle(b.parentElement);if(still||!ps||ps.display!=='flex'||!b.offsetParent){blurSwap(lab,txt);return}
const f=getComputedStyle(lab);mctx.font=fontOf(f);try{mctx.letterSpacing=f.letterSpacing}catch(e){}
const from=lab.dataset.t??lab.textContent,w0=b.getBoundingClientRect().width,w1=Math.max(parseFloat(getComputedStyle(b).minWidth)||0,w0+mctx.measureText(txt).width-mctx.measureText(from).width);
blurSwap(lab,txt);b.getAnimations().forEach(a=>a.id==='gw'&&a.cancel());b.style.width=w1+'px';
const a=b.animate([{width:w0+'px'},{width:w1+'px'}],{duration:380,easing:'cubic-bezier(.28,.11,.32,1)'});a.id='gw';
if(txt===b.dataset.label)a.onfinish=()=>{if(lab.dataset.t===b.dataset.label)b.style.width=''}}
function confirmBtn(b,txt){const lab=b.querySelector('.bl')||b;glideW(b,lab,txt);b.classList.add('done');clearTimeout(b._t);b._t=setTimeout(()=>{glideW(b,lab,b.dataset.label);b.classList.remove('done')},1300)}

/* hero: dishes with a 3D plate */
$('#picker').innerHTML=D.filter(d=>d.model).map(d=>'<button data-id="'+d.id+'" aria-label="'+esc(d.en)+'"><img src="'+d.th+'" alt=""></button>').join('');
/* the plate starts building as the finger goes down (or the mouse comes over it), a little before the click */
if(gl)for(const ev of ['pointerdown','pointerover'])$('#picker').addEventListener(ev,e=>{const b=e.target.closest('button');if(b&&heroR&&!cache.hero[b.dataset.id+'|']&&!cache.base[b.dataset.id+'|'])readyHero(b.dataset.id).catch(()=>{})});
$('#picker').onclick=e=>{const b=e.target.closest('button');if(b&&b.dataset.id!==(heroWant||hero.id))setHero(b.dataset.id)};setPick(hero.id,0);
$('#heroAdd').onclick=e=>{addItem(hero.id,defOpt(hero.id),1);confirmBtn(e.currentTarget,'Added')};
/* the plates take turns on their own: the chosen thumbnail's ring fills over PK seconds (CSS), and when it is full the next dish comes up.
   It holds still while the pointer is over the hero, while the plate is being turned, off screen, in a background tab or under a window;
   a pick by hand simply starts that dish's turn. Reduced motion: no auto turns */
{const pk=$('#picker'),hs=$('.hero'),PK=15;let over=false;
if(!still&&gl){pk.classList.add('auto');pk.style.setProperty('--pkdur',PK+'s');
hs.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')over=true});hs.addEventListener('pointerleave',()=>over=false);
const hold=()=>pk.classList.toggle('paused',over||document.hidden||!heroVisible||$('#dish').open||$('#cart').open||!!hero.held||heroWant!=null||!$('#mpanel').hidden);setInterval(hold,250);hold();
pk.addEventListener('animationend',e=>{if(e.animationName!=='pkfill')return;const ids=[...pk.querySelectorAll('button')].map(b=>b.dataset.id),i=ids.indexOf(heroWant||hero.id);setHero(ids[(i+1)%ids.length])})}
/* the dish's name floats over a thumbnail as the mouse comes over it: one label that glides from thumb to thumb */
if(matchMedia('(hover: hover)').matches){const tip=document.createElement('span');tip.className='ptip';tip.setAttribute('aria-hidden','true');pk.append(tip);
const show=b=>{tip.textContent=byId[b.dataset.id].en;const r=b.getBoundingClientRect(),q=pk.getBoundingClientRect();tip.style.setProperty('--x',(r.left-q.left+r.width/2)+'px');tip.classList.add('on')};
pk.addEventListener('pointerover',e=>{const b=e.target.closest('button');if(b)show(b)});pk.addEventListener('pointerleave',()=>tip.classList.remove('on'));
pk.addEventListener('focusin',e=>{const b=e.target.closest('button');if(b&&b.matches(':focus-visible'))show(b)});pk.addEventListener('focusout',()=>tip.classList.remove('on'))}
/* "Drag to turn" sits under the plate until the first turn */
const st=$('#heroStage');st.addEventListener('pointerdown',()=>st.classList.add('turned'),{once:true})}
/* the bar's 饱到 is written in once the hero's own big 饱到 has scrolled up under the bar, and unwritten, last stroke first, on the way back.
   Its box never changes size, so nothing in the bar moves */
{const bz=$('.brand .zh'),sv=zhSvg('饱到');if(bz&&sv){bz.innerHTML='<span class="vh">饱到</span>'+sv;const svg=bz.querySelector('svg'),vb=svg.viewBox.baseVal;if(vb&&vb.height)bz.style.width=svg.style.width=(1.2*vb.width/vb.height).toFixed(3)+'em';const ps=[...bz.querySelectorAll('.zs')],n=ps.length;
nextFrame().then(()=>ps.forEach((p,i)=>{p.removeAttribute('pathLength');let L=1;try{L=Math.ceil(p.getTotalLength())+2}catch(e){}p.style.setProperty('--L',L);p.style.setProperty('--i',i);p.style.setProperty('--j',n-1-i)}));bz.style.setProperty('--fd',(n*55+260)+'ms');
/* plain scroll check (no observer to go stale): on once the hero's own 饱到 has gone up under the bar */
/* going down it is written once the hero's 饱到 is fully under the bar; going up it is already unwriting while the hero's is still
   ~120px off, so the bar is clear by the time the big one shows (phones keep it right under the bar, met only in the last few pixels) */
let zq=0,zy=scrollY;const zchk=()=>{zq=0;const k=$('.hero .kicker'),hb=$('header .bar'),y=scrollY,up=y<zy;zy=y;const line=hb?hb.getBoundingClientRect().bottom:64,b=k?k.getBoundingClientRect().bottom:200-y;
if(b<line&&!up)bz.classList.add('on');else if(b>line-120&&(up||b>line))bz.classList.remove('on')};
$('.brand').addEventListener('click',()=>bz.classList.remove('on'));
const zreq=()=>{if(!zq)zq=requestAnimationFrame(zchk)};addEventListener('scroll',zreq,{passive:true});addEventListener('resize',zreq);(window.__introEnd||Promise.resolve()).then(zreq);zreq()}}$('#heroMore').onclick=e=>openDish(hero.id,true,e.currentTarget);

/* filters: what the dish is, then what it leaves out */
const F=[['all','All',()=>true],['rice','Rice',d=>d.opts===RICE],['noodles','Noodles',d=>!d.opts],['spicy','Spicy',d=>d.spice>=2],['protein','Protein',d=>d.n[1]>=50],
['np','Peanuts',d=>!d.al.includes('peanuts'),1],['ne','Egg',d=>!d.al.includes('egg'),1],['ns','Sesame',d=>!d.al.includes('sesame'),1]];let f='all';
/* sorting: the kitchen's own order first, then by price, protein or calories */
const SORTS=[['rec','Recommended',null],['price','Lowest price',(a,b)=>a.price-b.price],['protein','Most protein',(a,b)=>b.n[1]-a.n[1]],['light','Lightest',(a,b)=>a.n[0]-b.n[0]]];let sortBy='rec';
/* one kind of dish at a time, but any number of allergies at once: free-from chips stack */
const free=new Set();
/* the menu's controls: what kind of dish is one sliding switch; sorting and allergies live in one small panel behind a
   button that shows how many are set, so the menu header stays one tidy row instead of three rows of chips */
function filters(anim){
if(!$('#kinds').children.length){$('#kinds').innerHTML=F.filter(x=>!x[3]).map(x=>'<button data-f="'+x[0]+'" aria-pressed="false">'+x[1]+'</button>').join('');
$('#sorts').innerHTML=SORTS.map(x=>'<button data-s="'+x[0]+'" aria-pressed="false">'+x[1]+'</button>').join('');
$('#frows').innerHTML=F.filter(x=>x[3]).map(x=>'<label class="sw"><span>'+x[1]+'</span><input type="checkbox" role="switch" data-free="'+x[0]+'"><i aria-hidden="true"></i></label>').join('')}
document.querySelectorAll('#kinds button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f===f));
document.querySelectorAll('#sorts button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===sortBy));
document.querySelectorAll('#frows input').forEach(i=>i.checked=free.has(i.dataset.free));
const n=free.size+(sortBy!=='rec'?1:0);tick($('#fCount'),n||'');$('#fBtn').setAttribute('aria-label',n?'Sort & allergies, '+n+' set':'Sort & allergies');$('#fBtn').classList.toggle('set',!!n);$('#fClear').classList.toggle('on',!!n);
seg($('#kinds'),anim);tags(anim)}
/* what is set shows under the bar as small tags, each with its own x, so nobody has to open the panel to see (or undo) it */
const X='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg>';
function tags(anim){const box=$('#fTags'),want=[];if(sortBy!=='rec')want.push(['s',SORTS.find(x=>x[0]===sortBy)[1]]);for(const x of F)if(x[3]&&free.has(x[0]))want.push([x[0],'No '+x[1].toLowerCase()]);
const have=new Map([...box.children].filter(t=>!t._out).map(t=>[t.dataset.k,t]));
for(const [k,t] of have)if(!want.some(w=>w[0]===k&&w[1]===t.dataset.l)){t._out=1;if(!anim||still){t.remove();continue}
const w=t.offsetWidth;t.animate([{width:w+'px',opacity:1,transform:'none'},{width:'0px',marginRight:'-6px',opacity:0,transform:'scale(.85)'}],{duration:240,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'}).onfinish=()=>t.remove()}
let prev=null;for(const [k,l] of want){let t=have.get(k);if(t&&t.dataset.l!==l)t=null;if(!t){t=document.createElement('button');t.className='ftag';t.dataset.k=k;t.dataset.l=l;t.setAttribute('aria-label','Remove '+l);t.innerHTML='<span>'+l+'</span>'+X;
box.insertBefore(t,prev?prev.nextSibling:box.firstChild);if(anim&&!still){const w=t.offsetWidth;t.animate([{width:'0px',opacity:0,transform:'scale(.85)'},{width:w+'px',opacity:1,transform:'none'}],{duration:380,easing:'cubic-bezier(.22,1,.36,1)'})}}prev=t}}
$('#fTags').onclick=e=>{const t=e.target.closest('.ftag');if(!t||t._out)return;if(t.dataset.k==='s')sortBy='rec';else free.delete(t.dataset.k);filters(true);regrid()};
const regrid=()=>grid(false);
$('#kinds').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.f===f)return;f=b.dataset.f;filters(true);regrid()};
$('#sorts').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.s===sortBy)return;sortBy=b.dataset.s;filters(true);regrid()};
$('#frows').onchange=e=>{const i=e.target.closest('[data-free]');if(!i)return;i.checked?free.add(i.dataset.free):free.delete(i.dataset.free);filters(true);regrid()};
$('#fClear').onclick=()=>{if(!free.size&&sortBy==='rec')return;free.clear();sortBy='rec';filters(true);regrid()};
/* the panel is the button, grown: one shape whose outline opens from the button's own rounded rect out to the panel
   (and its colour turns from the button's to the panel's on the way), then the contents arrive one after another.
   Closing runs the same shape back into the button. The curve lands without overshoot, so the corners never wobble. */
const fBtn=$('#fBtn'),fPanel=$('#fPanel'),fBody=fPanel.firstElementChild,MORPH='cubic-bezier(.22,1,.36,1)';
function btnClip(){const R=fBtn.getBoundingClientRect(),P=fBody.getBoundingClientRect(),q=R.height*.03;
return 'inset('+(R.top-P.top+q)+'px '+(P.right-R.right+q)+'px '+(P.bottom-R.bottom+q)+'px '+(R.left-P.left+q)+'px round '+(R.height/2)+'px)'}
const small=matchMedia('(max-width:620px)'),fScrim=document.createElement('div');fScrim.className='fscrim';fScrim.hidden=true;document.body.appendChild(fScrim);
function panel(open){const isOpen=!fPanel.hidden&&!fPanel._closing;if(open===isOpen)return;fBtn.setAttribute('aria-expanded',open);
[fBody,fScrim].forEach(x=>x.getAnimations({subtree:true}).forEach(a=>a.cancel()));const kids=[...fBody.children],pop=small.matches;
const end=()=>{fPanel._closing=false;fPanel.hidden=true;fScrim.hidden=true;fPanel.classList.remove('on');document.documentElement.style.overflow='';[fBody,fScrim].forEach(x=>x.getAnimations({subtree:true}).forEach(a=>a.cancel()))};
if(open){fPanel._closing=false;fPanel.hidden=false;fPanel.classList.add('on');if(pop){fScrim.hidden=false;document.documentElement.style.overflow='hidden'}
if(still)return;
if(pop){/* phones: the same popup as the other windows, rising in over a dimmed page */
fScrim.animate([{opacity:0},{opacity:1}],{duration:300,easing:'ease-out'});
fBody.animate([{transform:'translateY(calc(100% + 24px))'},{transform:'none'}],{duration:520,easing:MORPH})}
else{const bg=[getComputedStyle(fBtn).backgroundColor,getComputedStyle(fBody).backgroundColor];
fBody.animate([{clipPath:btnClip(),backgroundColor:bg[0]},{clipPath:'inset(0px 0px 0px 0px round 26px)',backgroundColor:bg[1]}],{duration:480,easing:MORPH})}
kids.forEach((k,i)=>k.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:300,delay:(pop?120:70)+i*26,easing:MORPH,fill:'backwards'}))}
else{if(still)return end();fPanel._closing=true;let a;
if(pop){fScrim.animate([{opacity:1},{opacity:0}],{duration:260,easing:'ease-in',fill:'forwards'});
a=fBody.animate([{transform:'none'},{transform:'translateY(calc(100% + 24px))'}],{duration:300,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'})}
else{const bg=[getComputedStyle(fBody).backgroundColor,getComputedStyle(fBtn).backgroundColor];
kids.forEach(k=>k.animate([{opacity:1},{opacity:0}],{duration:120,easing:'linear',fill:'forwards'}));
a=fBody.animate([{clipPath:'inset(0px 0px 0px 0px round 26px)',backgroundColor:bg[0]},{clipPath:btnClip(),backgroundColor:bg[1]}],{duration:380,easing:MORPH,fill:'forwards'})}
a.onfinish=()=>{if(fPanel._closing)end()}}}
small.addEventListener('change',()=>{if(!fPanel.hidden)end_()});const end_=()=>{fPanel._closing=false;fPanel.hidden=true;fScrim.hidden=true;fPanel.classList.remove('on');document.documentElement.style.overflow='';fBtn.setAttribute('aria-expanded',false)};
fBtn.onclick=()=>panel(true);$('#fDone').onclick=()=>{panel(false);fBtn.focus({preventScroll:true})};
document.addEventListener('pointerdown',e=>{if(!fPanel.hidden&&!fPanel._closing&&!e.target.closest('.fbody'))panel(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!fPanel.hidden&&!fPanel._closing){panel(false);fBtn.focus()}});
const io=new IntersectionObserver(es=>{es.forEach(en=>{const c=cards.find(c=>c.el===en.target);if(c){c.vis=en.isIntersecting;c.dirty=true}});warmCards()},{rootMargin:'400px'});
const algTags=d=>'<div class="alg" aria-label="Contains '+d.al.map(a=>ALG[a]).join(', ')+'">'+d.al.map(a=>'<span'+(a==='peanuts'?' class="warn"':'')+'>'+ALG[a].replace(' (gluten)','')+'</span>').join('')+'</div>';
/* each card is built once and kept: filtering and sorting move the same cards (their plates stay drawn) instead of
   rebuilding the grid, so nothing blanks or flashes. Only the cards move; the rest of the page is left alone. */
const QTY='<span class="qty" aria-hidden="true"><span class="tk"></span>×</span>';
/* the plate pictures load a screen or so before their card is reached */
const picIO=new IntersectionObserver(es=>{for(const en of es)if(en.isIntersecting){picIO.unobserve(en.target);const c=cards.find(c=>c.el===en.target);if(c&&c.pic)c.pic()}},{rootMargin:'700px'});
const cardEl=new Map(),EASE_GRID='cubic-bezier(.22,1,.36,1)';
function makeCard(d){const live=gl&&d.model,w=document.createElement('div');w.innerHTML='<article class="card" data-open="'+d.id+'" tabindex="0" aria-label="'+esc(d.en)+', '+egp(d.price)+'. Open details"><div class="top">'+QTY+
(d.isNew?'<div class="rec new">New</div>':d.rec?CHEF:'<div class="rec" style="visibility:hidden">.</div>')+
'<h3>'+esc(d.en)+'</h3><div class="zh">'+d.zh+'</div></div><div class="media'+(live?'':' photo still')+'">'+(live?'<canvas width="'+CW+'" height="'+CH+'" aria-hidden="true"></canvas><button class="swap" data-swap aria-pressed="false" aria-label="Show the real photo"><i aria-hidden="true">3D</i><i aria-hidden="true">Photo</i></button>':'')+'<img alt="Photo of '+esc(d.en)+' from our kitchen" loading="lazy" '+(live?'data-src':'src')+'="'+d.photo+'"></div>'+
'<div class="facts"><span><b>'+d.n[0]+'</b>kcal</span><span><b>'+d.n[1]+' g</b>protein</span><span><b>'+d.meat.split(' ')[1]+' g</b>'+d.meat.split(' ')[0].toLowerCase()+'</span><span>'+spice(d.spice)+'</span></div>'+algTags(d)+
'<div class="cfoot"><span class="price">'+egp(d.price)+'</span><div class="cadd" data-id="'+d.id+'"></div></div></article>';const el=w.firstChild;paintCadd(el.querySelector('.cadd'),false);paintQty(el.querySelector('.qty'),qtyOf(d.id));
if(gl){const id=el.dataset.open,cv=el.querySelector('canvas');if(cv){const c={el,id,ctx:cv.getContext('2d'),model:null,rot:id.length,vis:false,dirty:true};
/* the card first shows a picture of its own plate (public/cards, rendered from this same view), so it appears at once; the live plate
   replaces it pixel for pixel when it is built. Phones never build card plates in the background, only for a card that is opened */
{const im=new Image();im.decoding='async';im.onload=()=>{if(c.model)return;c.ctx.clearRect(0,0,CW,CH);c.ctx.drawImage(im,0,0,CW,CH);if(!c.shown){c.shown=1;cv.classList.add('on')}};im.onerror=()=>{c.want=true;warmCards()};c.pic=()=>{c.pic=null;im.src=B+'cards/'+id+'.webp'};picIO.observe(el)}
/* only a mouse turns a card's plate: on touch a tap while scrolling counted as hover and set plates spinning */el.onpointerenter=e=>{if(e.pointerType!=='mouse')return;c.hover=true;/* build the window's plate ahead, so opening never stalls */if(!c.warm){c.warm=1;setTimeout(()=>modelForAsync('dish',id,defOpt(id)).then(md=>{/* and let the graphics card prepare it now, not at the handover */if(dR&&md!==dModel)warmGPU(md,dCam,true)}).catch(()=>{}),60)}};el.onpointerleave=()=>c.hover=false;cards.push(c)}}
return el}
/* card plates are built one at a time in idle moments, the ones on screen first, never all at once while the page loads
   (that froze the page for seconds); a card's plate fades in when it is first drawn */
let warming=0,warmOK=false;/* then the dish window's plates, so a tap on a card (no hover to warm it up on a phone) opens without a stall */
let dq=null;function warmDishes(){if(dq===null)dq=D.filter(d=>d.model).map(d=>d.id);const id=dq.shift();if(!id||!gl)return;ensureDR();
modelForAsync('dish',id,defOpt(id),true).then(m=>m!==dModel&&!dishDlg.open?prep(dR,dS,dCam,m):m).catch(()=>{}).finally(()=>idleP().then(warmDishes))}
function warmCards(){if(warming||!gl||!warmOK)return;const live=cards.filter(c=>!c.model&&c.el.isConnected&&(!LITE||c.want)),next=live.find(c=>c.vis)||live[0];if(!next)return warmDishes();warming=1;
idleP().then(()=>{if(!cardR){ensureCardR();warming=0;return warmCards()}modelForAsync('card',next.id,'',true).then(m=>prep(cardR,cardS,cardCam,m)).then(m=>{if(!next.model){next.model=m;next.dirty=true}},e=>console.error(e)).finally(()=>{warming=0;warmCards()})})}
const watch=el=>{const c=cards.find(c=>c.el===el);if(c){c.dirty=true;io.observe(el)}},unwatch=el=>{io.unobserve(el);const c=cards.find(c=>c.el===el);if(c)c.vis=false};
/* every card keeps the same row sizes whichever cards share its row, so filtering never resizes what is inside a card */
const nat=new Map();let natW=0,tmax=[];/* under the intro nobody sees the cards yet: measuring them waits a frame, so it is not one long block with the rest of the start */let rowsLater=document.documentElement.classList.contains('intro');
function lockRows(g){const w=g.clientWidth,cs=[...g.children].filter(e=>e.classList.contains('card')&&!e._leaving);
if(!cs.length)return;if(getComputedStyle(g).gridTemplateColumns.split(' ').length<2){g.style.gridAutoRows='';tmax=[];natW=0;return}
if(w!==natW){nat.clear();tmax=[];natW=w}
if(cs.some(c=>!nat.has(c.dataset.open))){g.style.gridAutoRows='';const rs=getComputedStyle(g).gridTemplateRows.split(' ').map(parseFloat).filter(x=>!isNaN(x));
/* every card spans 5 rows: the n-th row of each band is the same part (title, picture, facts, allergens, price) */
rs.forEach((h,i)=>{const k=i%5;tmax[k]=Math.max(tmax[k]||0,h)});for(const c of cs)nat.set(c.dataset.open,1)}
g.style.gridAutoRows=tmax.map(x=>Math.ceil(x)+'px').join(' ')}
function grid(rebuild){const fn=F.find(x=>x[0]===f)[2],fr=F.filter(x=>free.has(x[0])).map(x=>x[2]);const sf=SORTS.find(x=>x[0]===sortBy)[2],ds=D.filter(d=>fn(d)&&fr.every(g=>g(d)));if(sf)ds.sort(sf);tick($('#fN'),ds.length);$('#fNw').textContent=ds.length===1?'dish':'dishes';tick($('#fDoneN'),ds.length);$('#fDoneW').textContent=ds.length===1?'dish':'dishes';
const g=$('#grid');if(rebuild){io.disconnect();cards.length=0;cardEl.clear();g.innerHTML=''}
const anim=!rebuild&&!still&&g.children.length>0,gr=g.getBoundingClientRect(),h0=g.offsetHeight,before=new Map();
/* each card's own row sizes, read before anything moves: a leaving card is taken out of the grid, where it would lose them and its contents would jump */
const rows=new Map(),rowsOf=el=>{const ks=[...el.children],cs=getComputedStyle(el),top=k=>ks[k].offsetTop-parseFloat(getComputedStyle(ks[k]).marginTop);
const ends=[...ks.slice(1).map((_,k)=>top(k+1)),el.clientHeight-parseFloat(cs.paddingBottom)];return ends.map((e,k)=>(e-(k?ends[k-1]:parseFloat(cs.paddingTop)))+'px').join(' ')};
if(anim)for(const el of g.children)if(!el._leaving){before.set(el,el.getBoundingClientRect());if(el.classList.contains('card'))rows.set(el,rowsOf(el))}
const keep=ds.map(d=>{let el=cardEl.get(d.id);if(!el){el=makeCard(d);cardEl.set(d.id,el)}return el}),ks=new Set(keep);
/* cards that no longer match fade where they stood, out of the flow, while the rest close up */
for(const el of [...g.children]){if(ks.has(el)||el._leaving)continue;if(!anim||!el.classList.contains('card')){el.remove();unwatch(el);continue}
const a=before.get(el);Object.assign(el.style,{gridTemplateRows:rows.get(el)||'',position:'absolute',left:a.left-gr.left+'px',top:a.top-gr.top+'px',width:a.width+'px',height:a.height+'px',zIndex:0,pointerEvents:'none'});
el._leaving=el.animate([{opacity:1,transform:'none'},{opacity:0,transform:'scale(.95)'}],{duration:220,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});
const lv=el._leaving;lv.onfinish=()=>{if(el._leaving!==lv)return;el._leaving=null;el.remove();lv.cancel();el.removeAttribute('style');unwatch(el)}}
/* a card coming back starts clean: no leftover fade or move from an earlier change can keep it hidden */
for(const el of keep){if(el._leaving||!el.isConnected){el._leaving=null;el.getAnimations().forEach(x=>x.cancel());el.removeAttribute('style')}g.appendChild(el);watch(el)}
let em=g.querySelector('.empty');if(!ds.length&&!em){em=document.createElement('p');em.className='empty';em.textContent='No dishes match all of these. Try turning one off.';g.appendChild(em);if(anim)em.animate([{opacity:0},{opacity:1}],{duration:300,delay:140,fill:'backwards'})}else if(ds.length&&em)em.remove();
document.querySelectorAll('#grid .cadd').forEach(el=>paintCadd(el,false));warmCards();if(rowsLater){rowsLater=false;nextFrame().then(()=>lockRows(g))}else lockRows(g);
if(!anim)return;hold(800);
/* the rest glide from where they were; newcomers rise in once the space is there */
for(const el of keep){const a=before.get(el),b=el.getBoundingClientRect();if(a){const dx=a.left-b.left,dy=a.top-b.top;if(Math.abs(dx)+Math.abs(dy)>.5)el.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:560,easing:EASE_GRID})}
else el.animate([{opacity:0,transform:'translateY(14px) scale(.97)'},{opacity:1,transform:'none'}],{duration:460,delay:140,easing:EASE_GRID,fill:'backwards'})}
/* the grid's height eases too, so the page under it (and the scroll position) never snaps */
const h1=g.offsetHeight;if(Math.abs(h1-h0)>1)g.animate([{height:h0+'px'},{height:h1+'px'}],{duration:560,easing:EASE_GRID})}
/* once the page is idle, get the dish window's 3D ready (first plate built and prepared on the graphics card), so the first opening never stalls */
if(gl)(window.__introEnd||Promise.resolve()).then(()=>setTimeout(()=>idleP().then(()=>{try{const id=cards[0]&&cards[0].id;if(!id)return;ensureDR();modelForAsync('dish',id,defOpt(id),true).then(md=>{if(md!==dModel&&!dishDlg.open)return prep(dR,dS,dCam,md)}).catch(()=>{})}catch(e){}}),2500));
/* the card's Add morphs in place into a stepper, for the dish's default choice with no note */
const BIN='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
const lineOf=id=>cart.find(x=>same(x,id,defOpt(id),''));
function paintCadd(el,anim){const id=el.dataset.id,l=lineOf(id),q=l?l.q:0;if(el._q===q)return;const was=el._q;el._q=q;
if(q&&was){tick(el.querySelector('output'),q);const m=el.querySelector('[data-cd="-1"]');m.innerHTML=q>1?'−':BIN;m.classList.toggle('bin',q<2);el.querySelector('[data-cd="1"]').disabled=q>=20;return}
const w0=el.offsetWidth;
el.innerHTML=q?'<div class="cstep"><button data-cd="-1" class="'+(q<2?'bin':'')+'" aria-label="Remove one">'+(q>1?'−':BIN)+'</button><output class="tk"></output><button data-cd="1" aria-label="Add one">+</button></div>':
'<button class="plus" data-add="'+id+'" aria-label="Add '+esc(byId[id].en)+' to order"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>Add</button>';
if(q)tick(el.querySelector('output'),q);
if(anim&&!still&&w0){const w1=el.offsetWidth;el.animate([{width:w0+'px'},{width:w1+'px'}],{duration:420,easing:'cubic-bezier(.34,1.36,.64,1)'});
el.firstChild.animate([{opacity:0,filter:'blur(4px)'},{opacity:1,filter:'blur(0)'}],{duration:300,easing:'ease-out'})}}
/* how many of a dish are in the order (every choice and note together): a quiet pill on its card and in its window */
function qtyOf(id){return cart.reduce((n,l)=>n+(l.id===id?l.q:0),0)}
function paintQty(el,q){if(!el)return;el.classList.toggle('on',q>0);el.setAttribute('aria-hidden',q>0?'false':'true');if(q>0){const t=el.querySelector('.tk');if(!el.offsetParent||!t.children.length){t.textContent='';const n=document.createElement('span');n.textContent=q;t.append(n)}else tick(t,q)}}
function syncCards(){document.querySelectorAll('.cadd').forEach(el=>paintCadd(el,true));document.querySelectorAll('#grid .card').forEach(c=>paintQty(c.querySelector('.qty'),qtyOf(c.dataset.open)));{const dq=$('#dQty');if(dq.dataset.id)paintQty(dq,qtyOf(dq.dataset.id))}}
/* a card's photo sits hidden behind its 3D plate: it is fetched when someone reaches for the switch, not with the page */
const needPhoto=e=>{const s=e.target.closest('[data-swap]'),im=s&&s.parentElement.querySelector('img[data-src]');if(im){im.src=im.dataset.src;im.removeAttribute('data-src')}};
for(const t of ['pointerover','pointerdown','focusin'])$('#grid').addEventListener(t,needPhoto,{passive:true});
$('#grid').addEventListener('click',e=>{const sw=e.target.closest('[data-swap]');if(sw){e.stopPropagation();needPhoto(e);const m=sw.parentElement,on=!m.classList.contains('photo');m.classList.toggle('photo',on);sw.setAttribute('aria-pressed',on);sw.setAttribute('aria-label',on?'Show the 3D model':'Show the real photo');const c=cards.find(c=>c.el===sw.closest('.card'));if(c){c.photo=on;c.dirty=true}return}
const a=e.target.closest('[data-add]');if(a){e.stopPropagation();return addItem(a.dataset.add,defOpt(a.dataset.add),1)}
const s=e.target.closest('[data-cd]');if(s){e.stopPropagation();if(s.disabled)return;const id=s.closest('.cadd').dataset.id,l=lineOf(id);if(l){l.q=Math.min(20,l.q+ +s.dataset.cd);save()}return}
if(e.target.closest('.cadd'))return;const o=e.target.closest('[data-open]');if(o)openDish(o.dataset.open,false,o)});
$('#grid').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('.card'))openDish(e.target.dataset.open,false,e.target)});

/* ---------- dish sheet ---------- */
/* the facts tiles come alive as they appear: numbers count up from 0, the chili meter lights one pepper at a time and then
   names the level, the calorie bar draws in from the left. Desktop: they start as the tiles rise with the rest of the window,
   inside the same reveal time. Phones: each tile rises in as it scrolls into view, one after another. */
let factsIO=null;
function countUp(n,to,dur){const t0=performance.now(),f=t=>{const p=Math.min(1,(t-t0)/dur);n.textContent=Math.round(to*(1-Math.pow(1-p,4)));if(p<1&&n.isConnected)requestAnimationFrame(f)};requestAnimationFrame(f)}
function playTile(t,ph){t.classList.remove('wait','pre');t.classList.add('in');const w=ph?90:0;
t.querySelectorAll('.cn').forEach(n=>setTimeout(()=>countUp(n,+n.dataset.n,ph?700:600),w));
const sp=t.querySelector('.spice.big.dim');if(sp){const on=[...sp.querySelectorAll('i.on')];on.forEach((i,k)=>setTimeout(()=>i.classList.add('lit'),w+80+k*120));setTimeout(()=>sp.classList.remove('dim'),w+80+on.length*120)}}
function factsIn(){if(factsIO){factsIO.disconnect();factsIO=null}const bento=$('#side .bento');if(!bento||still)return;
const ph=matchMedia('(max-width:820px)').matches,tiles=[...bento.querySelectorAll('.tile')];
tiles.forEach(t=>{t.classList.add('pre');if(ph)t.classList.add('wait');t.querySelectorAll('.cn').forEach(n=>n.textContent='0');t.querySelector('.spice.big')?.classList.add('dim')});
/* desktop starts as the facts block's own rise begins (its delay in the window's stagger) */
const go=()=>{if(!bento.isConnected)return;let q=0,qt=0;factsIO=new IntersectionObserver(es=>{const now=performance.now();if(now-qt>250)q=0;qt=now;
for(const e of es){if(!e.isIntersecting)continue;factsIO.unobserve(e.target);const t=e.target;setTimeout(()=>playTile(t,ph),(q++)*(ph?80:30))}},{threshold:ph?.35:.1});tiles.forEach(t=>factsIO.observe(t))};
if(ph)go();else setTimeout(go,(parseFloat(getComputedStyle(bento).animationDelay)||0)*1000+40)}
/* protein, carbs and fat: pointing at a macro tile or its part of the calorie bar lights that macro and dims the others.
   Mouse: on hover. Touch: a tap lights it, a tap anywhere else or a scroll clears it. */
{const side=$('#side');let byTouch=false,lastType='mouse';
const hl=k=>{const b=side.querySelector('.bento');if(!b)return;if(k)b.dataset.hl=k;else delete b.dataset.hl;b.querySelectorAll('[data-m]').forEach(e=>e.classList.toggle('on',e.dataset.m===k));if(!k)byTouch=false};
side.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const m=e.target.closest('.bento [data-m]');hl(m?m.dataset.m:null)});
side.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hl(null)});
document.getElementById('dish').addEventListener('pointerdown',e=>{lastType=e.pointerType;if(e.pointerType!=='mouse'&&byTouch&&!e.target.closest('.bento [data-m]'))hl(null)},true);
side.addEventListener('click',e=>{if(lastType==='mouse')return;const m=e.target.closest('.bento [data-m]');if(!m)return;const b=side.querySelector('.bento');if(b.dataset.hl===m.dataset.m)hl(null);else{hl(m.dataset.m);byTouch=true}});
document.getElementById('dish').addEventListener('scroll',()=>{if(byTouch)hl(null)},true)}

const dishDlg=$('#dish');let cur={};
function openDish(id,apart,from){ensureDR();if(LITE){const cc=cards.find(c=>c.id===id);if(cc&&!cc.model){cc.want=true;warmCards()}}const d=byId[id];cur={id,o:defOpt(id),q:1};
const kc=[d.n[1]*4,d.n[2]*4,d.n[3]*9],kt=kc.reduce((a,b)=>a+b,0),share=kc.map(v=>Math.round(v/kt*100));
const cn=v=>'<span class="cn" data-n="'+v+'" style="--w:'+String(v).length+'">'+v+'</span>';
const macro=(k,name,g,i)=>'<div class="tile m-'+k+'" data-m="'+k+'"><span class="lbl"><i></i>'+name+'</span><b>'+cn(g)+'<small> g</small></b><span class="sub">'+share[i]+'% of calories</span></div>';
$('#side').innerHTML=(d.isNew?'<div class="rec new">New</div>':d.rec?CHEF:'')+'<h2 id="dName">'+esc(d.en)+'</h2><div class="zh">'+d.zh+'</div><p>'+esc(d.desc)+'</p>'+
'<div class="bento">'+
'<div class="tile cal"><span class="lbl">Calories per plate</span><b>'+cn(d.n[0])+'<small> kcal</small></b>'+
'<div class="split" role="img" aria-label="Calories come '+share[0]+'% from protein, '+share[1]+'% from carbohydrates, '+share[2]+'% from fat">'+['p','c','f'].map((k,i)=>'<i class="m-'+k+'" data-m="'+k+'" style="flex:'+share[i]+'"></i>').join('')+'</div></div>'+
'<div class="tile spicet"><span class="lbl">Spice</span>'+spice(d.spice,true)+'</div>'+
macro('p','Protein',d.n[1],0)+macro('c','Carbs',d.n[2],1)+macro('f','Fat',d.n[3],2)+
'<div class="tile"><span class="lbl">'+esc(d.meat.split(' ')[0])+'</span><b>'+cn(d.meat.split(' ')[1])+'<small> g</small></b><span class="sub">per plate</span></div>'+
'<div class="tile al"><span class="lbl">Contains</span><p>'+d.al.map(a=>a==='peanuts'?'<strong>'+ALG[a]+'</strong>':ALG[a]).join(', ')+'</p></div>'+
'</div><p class="fine">Estimates per plate. Ask the kitchen to confirm allergens before you order.</p>'+
(d.opts?'<div class="seg" role="group" aria-label="Choose">'+d.opts.map((o,i)=>'<button data-o="'+o.k+'" aria-pressed="'+!i+'">'+o.l+(o.fee?' +'+o.fee+' EGP':'')+'</button>').join('')+'</div>':'')+
'<div class="fld dnote"><textarea id="dNote" rows="1" maxlength="140" placeholder=" "></textarea><label for="dNote">Note for this dish (optional)</label></div>'+
'<div class="buy"><div class="step"><button data-q="-1" aria-label="Fewer">−</button><output id="dQ" class="tk"></output><button data-q="1" aria-label="More">+</button></div><button class="pill red" id="dAdd" data-label="Add to order"><span class="bl bs">Add to order</span><span class="tk" id="dAddP"></span></button></div>';
if(matchMedia('(max-width: 820px)').matches){const sg=$('#side>.seg'),by=$('#side .buy');if(sg&&by)by.prepend(sg)}paintAdd();{const qe=$('#dQty');qe.dataset.id=id;qe.querySelector('.tk').textContent='';paintQty(qe,qtyOf(id))}$('#dPhoto').src=d.photo;$('#dPhoto').alt='Photo of '+d.en+' from our kitchen';
const live=gl&&d.model;$('#vseg').hidden=!live;$('#view').classList.toggle('nomodel',!live);setView(!live);
if(live){showModel(apart);const cc=from&&cards.find(c=>c.el===from);dish.rot=cc?cc.rot:-.5;dish.vel=0;dish.hold=performance.now()+700;paintToggle()}
const card=from&&from.classList.contains('card')?from:null;openWin(dishDlg,from,card?{card,media:card.querySelector('.media.photo img')||card.querySelector('.media canvas')||card.querySelector('.media img'),target:$('#view'),land:mr=>plateLanding(card,mr),live:$('#dCanvas'),plate:back=>platePair(card,back),scroller:$('#dish .sheet')}:null);if(live)fit(dR,dCam,$('#view'));seg($('#side .seg'),false);seg($('#vseg'),false);stagger($('#side').children);dSheet.scrollTop=0;dbReset();dbMeasure();dishScroll();factsIn()}
/* the plate on show follows the choice: noodles instead of rice, meat or chicken filling */
function showModel(apart){if(dModel)dS.remove(dModel);dModel=modelFor('dish',cur.id,cur.o);dS.add(dModel);explodeT=explodeTo=apart?1:0;for(const l of dModel.userData.layers)l.obj.position.y=0;
labelsEl().innerHTML=dModel.userData.layers.map(l=>'<div class="lab" style="opacity:0"><i style="background:'+l.color+'"></i>'+esc(l.name)+'</div>').join('')}
let dPhoto=false;function setView(p,anim){dPhoto=p;const v=$('#view');if(!anim){v.classList.add('snap');requestAnimationFrame(()=>requestAnimationFrame(()=>v.classList.remove('snap')))}v.classList.toggle('isphoto',p);document.querySelectorAll('#vseg button').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.v==='photo')===p));seg($('#vseg'),anim)}
$('#vseg').onclick=e=>{const b=e.target.closest('button');if(b&&b.getAttribute('aria-pressed')!=='true')setView(b.dataset.v==='photo',true)};
/* both labels share one grid cell, so the cell is sized to the visible one; the width glides between them */
function paintToggle(){const b=$('#explode');b.classList.toggle('on',!!explodeTo);b.setAttribute('aria-pressed',!!explodeTo);
sizeTl()}
/* layout width (the window's opening zoom doesn't skew it); measured again whenever a label first gets a size, e.g. once the 3D view shows */
function sizeTl(){const tl=$('#explode .tl'),sp=tl&&tl.querySelector(explodeTo?'.b':'.a');if(sp&&sp.offsetWidth)tl.style.width=sp.offsetWidth+1+'px'}
if(window.ResizeObserver){const ro=new ResizeObserver(sizeTl);document.querySelectorAll('#explode .tl>*').forEach(e=>ro.observe(e))}
$('#explode').onclick=()=>{explodeTowards(explodeTo?0:1);paintToggle()};
function paintAdd(){tick($('#dQ'),cur.q);tick($('#dAddP'),egp(unit(cur)*cur.q));const lo=$('#side [data-q="-1"]'),hi=$('#side [data-q="1"]');if(lo)lo.disabled=cur.q<=1;if(hi)hi.disabled=cur.q>=20}
wireWin(dishDlg);
/* phones: scrolling the dish window shrinks the plate view into a small square at the top right while the dish's name
   settles into a bar across the top, and a tap on the bar scrolls back up so everything grows back into place.
   The view and the name are sticky (the browser pins them, in step with the scroll); only their size follows the scroll,
   so they are the same elements throughout, never copies. */
const dSheet=$('#dish .sheet'),dView=$('#view'),phone=matchMedia('(max-width:820px)'),dBar=document.createElement('div');
dBar.className='dbar';dBar.setAttribute('aria-hidden','true');dishDlg.append(dBar);
let dbOn=false,dbNat=[];const clamp01=v=>v<0?0:v>1?1:v,ease=t=>t*t*(3-2*t);
/* the name stays on one line (a long one is set a little smaller to fit), so in the bar it never breaks onto the Chinese line;
   in the bar it shrinks to fit the room left of the thumbnail, and the Chinese line sits just under it */
/* the text's own width from layout (not affected by the rise-in animation's transform) */
const textW=el=>{const w=el.style.width;el.style.width='max-content';const v=el.offsetWidth;el.style.width=w;return v};
function dbMeasure(){const h2=$('#side>h2'),zh=$('#side>.zh');if(!h2)return;h2.style.fontSize='';h2.style.scale='';if(zh){zh.style.scale='';zh.style.top=''}
if(phone.matches){const room=$('#side').clientWidth-parseFloat(getComputedStyle($('#side')).paddingLeft)*2,w=textW(h2),fs=parseFloat(getComputedStyle(h2).fontSize);if(w>room)h2.style.fontSize=Math.max(22,fs*room/w)+'px'}
dbNat=[h2,zh].filter(Boolean).map(el=>{let y=0,n=el;while(n&&n!==dSheet){y+=n.offsetTop;n=n.offsetParent}return{el,y,fs:parseFloat(getComputedStyle(el).fontSize),w:textW(el),lh:el.offsetHeight}});
if(phone.matches&&dbNat[0]){const o=dbNat[0],pl=parseFloat(getComputedStyle($('#side')).paddingLeft),avail=dView.offsetWidth-(14+52+12)-(14+36+8+36+12);/* docked, the name sits right of the plate thumbnail */dbDX=14+52+12-pl;o.to=Math.min(18/o.fs,avail/o.w);if(dbNat[1]){const z=dbNat[1];z.to=Math.min(15/z.fs,avail/z.w);z.el.style.top=Math.round(12+o.lh*o.to+2)+'px'}}}
let dbDX=0;function dbReset(){dView.style.transform=dView.style.clipPath='';dView.style.removeProperty('--vp');dView.classList.remove('thumb');dbNat.forEach(o=>{o.el.style.scale='';o.el.style.translate=''});dBar.style.opacity=0;dBar.classList.remove('on');dbOn=false}
function dishScroll(){if(!phone.matches||!dishDlg.open){if(dbOn)dbReset();return}dbOn=true;
const sc=dSheet.scrollTop,W=dView.offsetWidth,H=dView.offsetHeight,BAR=68,T=52,p=clamp01(sc/(H-BAR));
if(!p){dbReset();dbOn=true}else{
/* crop to a square, scale it down, and slide it to the bar's left end; the name follows to its right, and Share and Close keep the right end */
const sd=Math.min(W,H)*.66,cw=W+(sd-W)*p,ch=H+(sd-H)*p,k=(W+(T-W)*p)/cw,cx=(W-cw)/2,cy=(H-ch)/2,L=14*p,Tp=8*p;
dView.style.transform=`translate(${L-cx*k}px,${Tp-cy*k}px) scale(${k})`;dView.style.clipPath=`inset(${cy}px ${cx}px ${cy}px ${cx}px round ${(12*p+0.001)/k}px)`;
dView.style.setProperty('--vp',p);dView.classList.toggle('thumb',p>.35);
const b=clamp01((p-.55)/.4);dBar.style.opacity=b;dBar.classList.toggle('on',p>.95)}
/* the name and its Chinese line shrink as they reach the top, where they stay */
for(const [i,o] of dbNat.entries()){const top=i?parseFloat(o.el.style.top)||38:12,n=o.y-sc,q=ease(clamp01((130-n)/(130-top))),to=o.to||(i?15/o.fs:18/o.fs);o.el.style.scale=q?String(1+(to-1)*q):'';o.el.style.translate=q?(dbDX*q).toFixed(1)+'px 0':''}}
dSheet.addEventListener('scroll',dishScroll,{passive:true});phone.addEventListener('change',()=>{dbReset();dbMeasure();dishScroll()});
dishDlg.addEventListener('click',e=>{if(!dBar.classList.contains('on')||e.target.closest('.close'))return;if(e.clientY-dishDlg.getBoundingClientRect().top<68){e.stopPropagation();dSheet.scrollTo({top:0,behavior:still?'auto':'smooth'})}},true);
dView.addEventListener('click',e=>{if(dView.classList.contains('thumb')){e.stopPropagation();dSheet.scrollTo({top:0,behavior:still?'auto':'smooth'})}},true);
dishDlg.addEventListener('click',e=>{
const b=e.target.closest('[data-o]');if(b&&b.getAttribute('aria-pressed')!=='true'){cur.o=b.dataset.o;dishDlg.querySelectorAll('[data-o]').forEach(x=>x.setAttribute('aria-pressed',x===b));seg(b.parentElement,true);paintAdd();if(gl&&byId[cur.id].model){const keep=explodeTo;showModel(keep);explodeT=keep}}
const q=e.target.closest('[data-q]');if(q&&!q.disabled){cur.q=Math.max(1,Math.min(20,cur.q+ +q.dataset.q));paintAdd()}
/* Add keeps the sheet open, so the next choice or another portion is one tap away */
const a=e.target.closest('#dAdd');if(a){const n=$('#dNote').value.trim().replace(/\s+/g,' ').slice(0,140);addItem(cur.id,cur.o,cur.q,n);confirmBtn(a,'Added');
if(n){$('#dNote').value=''}if(cur.q>1){cur.q=1;paintAdd()}}});

/* ---------- cart ---------- */
const cartDlg=$('#cart');let stage='items',tried=false,draft=null;const me=store.get('bd-me',null);wireWin(cartDlg);
const openCart=e=>{/* never during the opening morph: the bag and the packed plates get ready once it has settled and the page is calm */if(gl)setTimeout(warmPack,900);stage='items';tried=false;paintCart();const ob=e&&e.currentTarget;openWin(cartDlg,ob,ob&&ob.id==='mbarBtn'?{card:ob,pill:true}:null);stagger([...$('#cBody').children,...$('#cFoot').children])};$('#openCart').onclick=openCart;$('#mbarBtn').onclick=openCart;
const lineName=l=>{const o=opt(l.id,l.o);return byId[l.id].en+(o?' ('+o.l.toLowerCase()+')':'')};
const minus=l=>l.q>1?'<span aria-hidden="true">−</span>':BIN;
function paintLine(row,l){tick(row.querySelector('output'),l.q);const m=row.querySelector('[data-d="-1"]');
if((l.q>1)!==(m.dataset.k==='1')){m.dataset.k=l.q>1?'1':'0';m.innerHTML=minus(l);m.setAttribute('aria-label',l.q>1?'Remove one':'Remove '+lineName(l));if(!still)m.firstChild.animate([{opacity:0,scale:.6},{opacity:1,scale:1}],{duration:320,easing:'cubic-bezier(.34,1.56,.64,1)'})}
row.querySelector('[data-d="1"]').disabled=l.q>=20;tick(row.querySelector('.lt'),egp(unit(l)*l.q))}
const rowHTML=(l,i)=>'<div class="ci" data-i="'+i+'"><img src="'+byId[l.id].th+'" alt=""><div class="cmain"><b>'+esc(lineName(l))+'</b><small class="tk lt"></small>'+
(l.n?'<span class="cnote">'+esc(l.n)+'</span>':'')+'<button class="nbtn" data-note>'+(l.n?'Edit note':'Add a note')+'</button></div><div class="step"><button data-d="-1" data-k="'+(l.q>1?1:0)+'" aria-label="'+(l.q>1?'Remove one':'Remove '+esc(lineName(l)))+'">'+minus(l)+'</button><output class="tk"></output><button data-d="1" aria-label="Add one">+</button></div></div>';
/* Clear all: the first tap arms it (the label melts to "Tap to clear"; both labels share one cell, so the width never changes), a second tap within 3 s empties the order */
let clearT=0;function clearArm(on){const b=$('#cClear');clearTimeout(clearT);if(b.classList.contains('arm')===on)return;b.classList.toggle('arm',on);b.setAttribute('aria-label',on?'Tap again to clear the order':'Clear all');if(on)clearT=setTimeout(()=>clearArm(false),3000)}
$('#cClear').onclick=()=>{if(!$('#cClear').classList.contains('arm'))return clearArm(true);clearArm(false);goEmpty([...$('#cBody').querySelectorAll('.ci,.ned')])};
/* the order empties as one movement, nothing blinks out: the rows are drawn up and away into a blur, the subtotal and links
   fold shut while the red button stays where it is and its words melt into "Browse the menu", then the empty bag rises in */
let emptying=false;function goEmpty(rows){const cb=$('#cBody'),cf=$('#cFoot'),cl=$('#cClear');
if(still||emptying){cart=[];save();paintCart();return}emptying=true;cb.inert=cf.inert=true;
const EIN='cubic-bezier(.55,0,.75,.2)',to=cl.hidden?cb.getBoundingClientRect():cl.getBoundingClientRect(),tx=to.left+to.width/2,ty=cl.hidden?to.top:to.top+to.height/2;let end=0;
rows.forEach((r,i)=>{const b=r.getBoundingClientRect(),d=Math.min(i,6)*40;end=Math.max(end,d+420);r.style.transformOrigin='100% 0';
r.animate([{transform:'none',opacity:1,filter:'blur(0)'},{transform:'translate('+((tx-b.right)*.45).toFixed(1)+'px,'+((ty-b.top)*.6).toFixed(1)+'px) scale(.3)',opacity:0,filter:'blur(10px)'}],{duration:420,delay:d,easing:EIN,fill:'forwards'})});
if(!cl.hidden)cl.animate([{opacity:1,filter:'blur(0)'},{opacity:0,filter:'blur(6px)'}],{duration:260,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'});
const btn=cf.querySelector('.pill.red');
[...cf.children].filter(x=>x!==btn).forEach(x=>{const cs=getComputedStyle(x);x.style.overflow='hidden';x.animate([{height:x.offsetHeight+'px',marginTop:cs.marginTop,marginBottom:cs.marginBottom,opacity:1,filter:'blur(0)'},{height:'0px',marginTop:'0px',marginBottom:'0px',paddingTop:'0px',paddingBottom:'0px',opacity:0,filter:'blur(6px)'}],{duration:440,delay:100,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards'})});
if(btn){btn.classList.add('bs');blurSwap(btn,'Browse the menu')}
setTimeout(()=>{cart=[];save();paintCart();cb.inert=cf.inert=false;cl.getAnimations().forEach(a=>a.cancel());const em=cb.querySelector('.empty');if(em)stagger([...em.children]);emptying=false},Math.max(end,540)+30)}
function paintCart(){const cb=$('#cBody'),cf=$('#cFoot');clearArm(false);$('#cClear').hidden=!(stage==='items'&&cart.length);
if(!cart.length){blurSwap($('#cTitle'),'Your order');cb.innerHTML='<div class="empty"><svg class="ebag" viewBox="58 30 84 112" aria-hidden="true"><ellipse cx="100.0" cy="121.0" rx="36" ry="18" fill="#1d1d1f" fill-opacity=".09"/><g class="erock"><polygon points="94.8,45.0 122.5,61.0 122.5,63.1 105.2,73.1 77.5,57.1 77.5,55.0" fill="#9f7d55"/><polygon points="77.5,72.5 105.2,88.5 105.2,133.0 77.5,117.0" fill="#dcc09a"/><polygon points="105.2,88.5 122.5,78.5 122.5,123.0 105.2,133.0" fill="#c9a77c"/><path d="M113.9 117.0L113.9 84.0" stroke="#b38f63" stroke-width="1.1" stroke-opacity=".9" stroke-linecap="round" fill="none"/><path d="M105.2 133.0L113.9 117.0" stroke="#b38f63" stroke-width="1.1" stroke-opacity=".9" stroke-linecap="round" fill="none"/><path d="M122.5 123.0L113.9 117.0" stroke="#b38f63" stroke-width="1.1" stroke-opacity=".9" stroke-linecap="round" fill="none"/><polygon points="77.5,55.0 80.6,58.5 83.6,58.6 86.7,62.0 89.8,62.1 92.9,65.6 96.0,65.7 99.0,69.1 102.1,69.2 105.2,72.7 105.2,89.0 77.5,73.0" fill="#dcc09a"/><polygon points="105.2,71.0 108.7,70.7 112.1,67.0 115.6,66.7 119.1,63.0 122.5,62.7 122.5,79.0 105.2,89.0" fill="#c9a77c"/><path d="M113.9 84.0L113.9 67.0M113.9 84.0L113.9 67.0" stroke="#b38f63" stroke-width="1.1" stroke-linecap="round" fill="none"/></g></svg><b>Your bag is empty</b><span>Pick a dish from the menu and it goes in here.</span></div>';cf.innerHTML='<button class="pill red full" data-close data-go="menu">Browse the menu</button>';return}
if(stage==='items'){blurSwap($('#cTitle'),'Your order');
cb.innerHTML=cart.map(rowHTML).join('');cb.querySelectorAll('.ci').forEach((r,i)=>paintLine(r,cart[i]));
cf.innerHTML='<div class="tot"><span>Subtotal</span><span class="tk" id="sub"></span></div><p class="fine">We deliver in Alexandria only. The kitchen confirms the delivery fee on WhatsApp.</p><button class="pill red full" id="toCheckout">Continue to delivery details</button><div class="links"><button class="link" id="shareBag">Share this order</button></div>';tick($('#sub'),egp(total()))}
else{blurSwap($('#cTitle'),'Delivery details');const v=draft||me||{};
const inp=(id,lab,extra,val)=>'<div class="fld"><input id="'+id+'" placeholder=" " '+extra+' value="'+esc(val||'')+'"><label for="'+id+'">'+lab+'</label></div><div class="err" id="e-'+id+'"><span class="bs" aria-live="polite"></span></div>';
cb.innerHTML='<form id="co" novalidate>'+inp('fn','Full name','autocomplete="name" required',v.fn)+inp('ph','Mobile number','type="tel" inputmode="tel" autocomplete="tel" required',v.ph)+
inp('ar','Area, for example Smouha','autocomplete="address-level3" aria-describedby="arl" required',v.ar)+areaHint+inp('st','Street and building','autocomplete="street-address" required',v.st)+
'<div class="two"><div>'+inp('fl','Floor','inputmode="numeric"',v.fl)+'</div><div>'+inp('ap','Apartment','',v.ap)+'</div></div>'+
inp('lm','Landmark (optional)','',v.lm)+'<div class="fld"><textarea id="nt" rows="2" placeholder=" ">'+esc(v.nt||'')+'</textarea><label for="nt">Notes for the whole order (optional)</label></div>'+
'<label class="sw"><span>Remember my details on this device</span><input type="checkbox" role="switch" id="rm" '+(me?'checked':'')+'><i aria-hidden="true"></i></label></form>';
cf.innerHTML='<div class="tot"><span>Subtotal</span><span class="tk" id="sub"></span></div><p class="fine">Next, your order is packed and you send it on WhatsApp. Nothing sends until you press send there.</p><button class="pill red full" id="packIt">Pack my order</button><div class="links"><button class="link" id="back">Back to order</button><button class="link" id="copy" data-label="Copy order text"><span class="bl bs">Copy order text</span></button></div>';tick($('#sub'),egp(total()))}}
function goStage(to){if(stage===to)return;const cb=$('#cBody'),cf=$('#cFoot');
const swap=()=>{stage=to;paintCart();cb.scrollTop=0;stagger([...cb.querySelectorAll('.ci,.fld,.two,.sw,.empty'),...cf.children]);if(to==='form')setTimeout(()=>{const f=$('#fn');if(f)f.focus({preventScroll:true})},still?0:260)};
if(still)return swap();
Promise.all([cb,cf].map(el=>el.animate([{opacity:1},{opacity:0}],{duration:140,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'}).finished)).then(()=>{swap();[cb,cf].forEach(el=>el.getAnimations().forEach(a=>a.cancel()))})}
/* a note belongs to ONE portion: on a line of several, it splits that portion off into its own row */
function setNote(i,text){const l=cart[i];if(!l)return;const n=text.trim().replace(/\s+/g,' ').slice(0,140);if(n===l.n)return paintCart();
let at=i;if(l.q>1&&n){l.q-=1;const twin=cart.find(x=>same(x,l.id,l.o,n));if(twin){twin.q+=1;at=cart.indexOf(twin)}else{cart.splice(i+1,0,{id:l.id,o:l.o,q:1,n});at=i+1}}
else{l.n=n;const twin=cart.find((x,j)=>j!==i&&same(x,l.id,l.o,n));if(twin){twin.q+=l.q;cart.splice(i,1);at=cart.indexOf(twin)}}
save();paintCart();const r=$('#cBody').children[at];if(r&&!still)r.animate([{background:'rgba(208,16,30,.08)'},{background:'transparent'}],{duration:900,easing:'ease-out'})}
function editNote(row){if(row.querySelector('.ned'))return;const i=+row.dataset.i,l=cart[i];
const ed=document.createElement('div');ed.className='ned';ed.innerHTML='<div class="fld"><input id="ne'+i+'" maxlength="140" placeholder=" " value="'+esc(l.n)+'"><label for="ne'+i+'">'+(l.q>1&&!l.n?'Note for one of these':'Note for this dish')+'</label></div><div class="nact"><button class="link" data-nsave>Save note</button>'+(l.n?'<button class="link" data-nclear>Remove note</button>':'')+'<button class="link" data-ncancel>Cancel</button></div>';
row.after(ed);if(!still)ed.animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'none'}],{duration:260,easing:'cubic-bezier(.22,1,.36,1)'});const f=ed.querySelector('input');f.focus();
f.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();setNote(i,f.value)}if(e.key==='Escape'){e.stopPropagation();e.preventDefault();paintCart()}})}
cartDlg.addEventListener('click',e=>{
if(e.target.closest('[data-note]'))return editNote(e.target.closest('.ci'));
if(e.target.closest('[data-nsave]')){const ed=e.target.closest('.ned');return setNote(+ed.previousElementSibling.dataset.i,ed.querySelector('input').value)}
if(e.target.closest('[data-nclear]')){const ed=e.target.closest('.ned');return setNote(+ed.previousElementSibling.dataset.i,'')}
if(e.target.closest('[data-ncancel]'))return paintCart();
const s=e.target.closest('[data-d]');if(s&&!s.disabled){const row=s.closest('.ci'),l=cart[+row.dataset.i];if(!l)return;l.q=Math.min(20,l.q+ +s.dataset.d);
if(l.q<=0){s.disabled=true;if(!cart.some(x=>x!==l&&x.q>0)){clearArm(false);return goEmpty([row])}collapse(row,()=>{save();paintCart()});return}
save();paintLine(row,l);tick($('#sub'),egp(total()))}
if(e.target.id==='toCheckout'){goStage('form');setTimeout(warmPack,700)}if(e.target.closest('#shareBag'))shareLink(bagURL(),'My Bao Dao order','Add these plates to your bag:');
if(e.target.id==='back')goStage('items');
if(e.target.closest('#packIt')){const m=check();if(m)pack(m)}
const cp=e.target.closest('#copy');if(cp){const m=check();if(m)navigator.clipboard.writeText(m).then(()=>{confirmBtn(cp,'Copied');toast('Order copied')},()=>toast('Copy blocked. Use the WhatsApp button.'))}});
wireArea(cartDlg);
cartDlg.addEventListener('input',e=>{if(tried&&e.target.matches('#co input'))check(true)});
const val=id=>$('#'+id).value.trim().replace(/\s+/g,' ').slice(0,200);
function check(quiet){if(!quiet)tried=true;const v={fn:val('fn'),ph:val('ph').replace(/[^\d+]/g,''),ar:val('ar'),st:val('st'),fl:val('fl'),ap:val('ap'),lm:val('lm')};
const errs={fn:v.fn.length<2?'Enter your name.':'',ph:/^(\+?20|0)?1[0125]\d{8}$/.test(v.ph)?'':'Enter an Egyptian mobile number, for example 01012345678.',ar:v.ar?'':'Enter your area.',st:v.st?'':'Enter your street and building.'};
let first;for(const k in errs){const box=$('#e-'+k);box.classList.toggle('on',!!errs[k]);if(errs[k])blurSwap(box.firstChild,errs[k]);$('#'+k).setAttribute('aria-invalid',!!errs[k]);if(errs[k]&&!first)first=k}
if(first){if(!quiet){const f=$('#'+first);f.focus();if(!still)f.parentElement.animate([{translate:'0'},{translate:'-6px'},{translate:'5px'},{translate:'-3px'},{translate:'0'}],{duration:320,easing:'ease-out'})}return null}
if(quiet)return null;
draft={...v,nt:$('#nt').value};if($('#rm').checked)store.set('bd-me',v);else store.del('bd-me');
const ref='BD-'+new Date().toISOString().slice(5,10).replace('-','')+'-'+Math.floor(1000+Math.random()*9000);lastRef=ref;
const addr=[v.st,v.fl&&'Floor '+v.fl,v.ap&&'Apt '+v.ap,v.ar].filter(Boolean).join(', ');
return['Hi Bao Dao, I would like to order:','Order ref: '+ref,'',...cart.flatMap((l,i)=>[(i+1)+') '+l.q+' x '+lineName(l)+' = '+egp(unit(l)*l.q),...(l.n?['    Note: '+l.n]:[])]),'','Subtotal: '+egp(total()),'Delivery fee: please confirm','',
'Name: '+v.fn,'Phone: '+v.ph,'Address: '+addr,v.lm?'Landmark: '+v.lm:null,val('nt')?'Order notes: '+val('nt').slice(0,300):null].filter(x=>typeof x==='string').join('\n')}

/* ---------- the finale: the order is packed into the bag, sealed, then sent ----------
   The ordered dishes drop into the bag's opening as small 3D plates,
   followed by chopsticks and napkins, the top folds over and the sticker presses on. Edit order
   runs it backwards and returns to the cart with everything kept: items, notes, details. */
const packDlg=$('#pack');let bag=null,packMsg='',packing=false,lastRef='';
/* the receipt: who, where, every line with its choice and note, and the total */
function receipt(){const d=draft||{},n=count(),addr=[d.st,d.fl&&'Floor '+d.fl,d.ap&&'Apt '+d.ap,d.ar].filter(Boolean).join(', ');
$('#pkRcpt').innerHTML='<div class="rc-head"><span>Bao Dao <span class="zh">饱到</span></span><span>'+esc(lastRef)+'</span></div>'+
'<dl class="rc-who"><div><dt>For</dt><dd>'+esc(d.fn||'')+'<small>'+esc(d.ph||'')+'</small></dd></div><div><dt>Deliver to</dt><dd>'+esc(addr)+(d.lm?'<small>Near '+esc(d.lm)+'</small>':'')+'</dd></div></dl>'+
'<ul class="rc-items">'+cart.map(l=>{const o=opt(l.id,l.o);return'<li><span class="q">'+l.q+'×</span><span class="nm">'+esc(byId[l.id].en)+(o?'<small>'+esc(o.l)+'</small>':'')+(l.n?'<em>'+esc(l.n)+'</em>':'')+'</span><span class="pr">'+egp(unit(l)*l.q)+'</span></li>'}).join('')+'</ul>'+
(d.nt?'<p class="rc-note">'+esc(d.nt)+'</p>':'')+
'<div class="rc-sum"><div><span>Subtotal, '+n+(n===1?' item':' items')+'</span><span>'+egp(total())+'</span></div><div><span>Delivery</span><span>Confirmed on WhatsApp</span></div><div class="tot"><span>Total</span><span>'+egp(total())+'</span></div></div>'}
/* the finale: first only the bag, filling the window, while the order goes in; once it is sealed
   the bag glides to the middle of the left half and the receipt slides in from the right */
/* the bag (model, paper textures, its own graphics context) is prepared in the background as soon as the order window opens, so Pack my order never waits on a download */
/* the finale's plates: copies of the shared builds (cheap), with the dish's layers mapped onto the copy so the dumplings' sauce dishes still travel apart */
const packModel=l=>{const o=l.o||'',k=l.id+'|'+o,b=cache.base[k];if(!b)return build(l.id,l.o);
/* the first time, the copy that was prepared in the bag's context goes in itself (its buffers are already uploaded) */
const w=cache.pack[k];if(w&&w.userData.bagReady&&!w.userData.used){w.userData.used=true;delete cache.pack[k];const ls=b.userData.layers||[];w.userData.layers=ls.map(x=>({...x,obj:w.children[b.children.indexOf(x.obj)]})).filter(x=>x.obj);return w}
const m=shared(l.id,o),ls=b.userData.layers||[];m.userData.layers=ls.map(x=>({...x,obj:m.children[b.children.indexOf(x.obj)]})).filter(x=>x.obj);return m};
/* ahead of Pack my order: the bag, then every ordered plate built and prepared in the bag's graphics context, a piece at a time while the page is calm */
let packW=null;function warmPack(){if(!gl||packW)return;packW=(async()=>{try{await idleP();await prepBag();for(const l of cart.slice(0,8)){await idleP();const m=await modelForAsync('pack',l.id,l.o||'',true);await bag.warm(m)}}catch(e){}finally{packW=null}})()}
let bagP=null;function prepBag(){if(!gl)return Promise.reject(new Error('no webgl'));if(!bagP)bagP=(async()=>{try{await document.fonts.load('300px "Zhi Mang Xing"','饱到');await document.fonts.load('600 40px Onest')}catch(e){}bag=await createBag($('#pkCanvas'),B,idleP);new ResizeObserver(()=>bag.resize()).observe($('#pkStage'));return bag})();bagP.catch(()=>{bagP=null});return bagP}
async function pack(msg){packMsg=msg;packing=true;closeWin(cartDlg);
$('#pkSend').href='https://wa.me/'+WHATSAPP+'?text='+encodeURIComponent(msg);
receipt();packDlg.classList.remove('sealed','nogl','out');packDlg.classList.add('scene');
openWin(packDlg);
if(!gl){packDlg.classList.remove('scene');packDlg.classList.add('sealed','nogl');packing=false;return}
if(!bag){try{await prepBag()}catch(e){console.error(e);packDlg.classList.remove('scene');packDlg.classList.add('sealed','nogl');packing=false;return}}
bag.resize();bag.reset(false);bag.start();
if(still){bag.reset(true);packDlg.classList.remove('scene');seal(true);return}
await new Promise(r=>setTimeout(r,420));
/* the ordered dishes go in as their own 3D plates, then chopsticks and napkins (bag3d.js fill) */
await bag.fill(cart.slice(0,8).map(l=>({id:l.id,o:l.o,m:()=>packModel(l)})));
await new Promise(r=>setTimeout(r,250));await bag.seal();await new Promise(r=>setTimeout(r,300));seal(false)}
function seal(instant){packing=false;packDlg.classList.remove('scene');packDlg.classList.add('sealed');$('#pkTitle').textContent='Packed and sealed.';setTimeout(()=>{const sc=$('.pk-scroll');sc.classList.toggle('more',sc.scrollHeight>sc.clientHeight+1)},950);
if(!instant){const els=document.querySelectorAll('#pkTitle,.rcpt,.pk-act,#pkCopy');els.forEach(e=>e.style.opacity=0);setTimeout(()=>{els.forEach(e=>e.style.opacity='');stagger(els)},420)}}
async function unpack(){if(packing)return;packDlg.classList.remove('sealed');packDlg.classList.add('scene','out');if(bag&&!still){await new Promise(r=>setTimeout(r,420));await bag.unseal()}closeWin(packDlg);setTimeout(()=>{bag&&bag.stop();stage='form';paintCart();openWin(cartDlg);stagger([...$('#cBody').children,...$('#cFoot').children])},still?0:220)}
wireWin(packDlg);
packDlg.addEventListener('cancel',()=>{bag&&bag.stop()});
packDlg.addEventListener('close',()=>{bag&&bag.stop()});
$('#pkEdit').onclick=unpack;
/* closed with the ✕, Esc or the backdrop: stop drawing; the order stays in the cart */
packDlg.addEventListener('close',()=>{bag&&bag.stop();packing=false});
$('#pkSend').addEventListener('click',()=>setTimeout(()=>toast('Order opened in WhatsApp. Press send there.'),300));
$('#pkCopy').onclick=e=>{const b=e.currentTarget;navigator.clipboard.writeText(packMsg).then(()=>{b.classList.add('ok');clearTimeout(b._t);b._t=setTimeout(()=>b.classList.remove('ok'),1800);toast('Order copied')},()=>toast('Copy blocked. Use the WhatsApp button.'))};
addEventListener('resize',()=>{if(packDlg.open&&bag)bag.resize()});

/* ---------- page ---------- */
document.querySelectorAll('[data-wa]').forEach(a=>{a.href='https://wa.me/'+WHATSAPP;a.textContent=WA_SHOWN});document.querySelectorAll('[data-wa-icon]').forEach(a=>a.href='https://wa.me/'+WHATSAPP);
/* the first visit of a session opens with 饱到 being written (index.html sets .intro before paint) */
const intro=document.documentElement.classList.contains('intro');
/* the intro runs from index.html; the 3D starts when 饱到 has landed (window.__introGate), so it never stalls the drawing */

filters();addEventListener("resize",()=>filters(false));
/* the 3D is set up straight away, before 饱到 starts being written, and the first plate is built in small slices while it
   is written (the strokes keep drawing smoothly), so everything is ready when the logo settles and the page rises */
if(gl){try{initGL();const heroUp=coreSteps(nextFrame).then(nextFrame).then(initHero);new IntersectionObserver(es=>heroVisible=es[0].isIntersecting).observe($('#heroStage'));
/* the first plate is built in 10 ms slices (6 elsewhere): the intro's strokes still draw smoothly and a phone has it ready sooner */heroUp.then(()=>modelForAsync('hero','yuxiang','',false,10)).then(m=>warmGPU(m,heroCam,false))
.then(()=>window.__introGate||0)
/* the plate's first draw (its textures go to the graphics card, its shadow shaders are made) is a long frame: it is held until
   饱到 has finished filling in and is gliding up into the header, a move the browser runs on its own, so that frame is never seen */
.then(()=>new Promise(r=>setTimeout(r,intro?420:0))).then(()=>{/* a dish picked before the first plate was ready keeps its place */if(!heroModel&&!heroWant)setHero('yuxiang');requestAnimationFrame(loop)}).catch(err=>{console.error(err);gl=false;$('#heroStage').style.display='none'});
(window.__introBuild||Promise.resolve()).then(()=>setTimeout(()=>hero.wait=0,80))}catch(err){console.error(err);gl=false;$('#heroStage').style.display='none'}}
else{$('#heroStage').innerHTML='<img alt="" src="'+byId.yuxiang.photo+'" style="height:100%;border-radius:28px">';setPick('yuxiang')}
grid(true);save();{/* in-page links scroll smoothly without writing #menu into the address bar, so a refresh never jumps back to a section */
const goTo=h=>scrollToTarget(h==='#top'?null:document.querySelector(h));
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey)return;const h=a.getAttribute('href');if(h.length<2)return;e.preventDefault();goTo(h)});
/* Browse the menu (empty order): once the window has closed, glide to the menu */
/* the paper-bag drawing in How ordering works runs on SVG's own clock; with reduced motion it holds still on the sealed bag */
if(matchMedia('(prefers-reduced-motion: reduce)').matches)document.querySelectorAll('.bagill').forEach(v=>{try{v.pauseAnimations();v.setCurrentTime(4.8)}catch(e){}});
cartDlg.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g)cartDlg.addEventListener('close',()=>requestAnimationFrame(()=>goTo('#'+g.dataset.go)),{once:true})})}{/* the order pill slides down out of the way while a dish is open, and back as it closes */const mb=$('#mbar'),sync=()=>mb.classList.toggle('away',dishDlg.open&&!dishDlg.classList.contains('closing'));new MutationObserver(sync).observe(dishDlg,{attributes:true,attributeFilter:['open','class']})}{/* the card dips only when the card itself is pressed, never for a button or switch inside it */let pc=null;const up=()=>{if(pc){pc.classList.remove('prs');pc=null}};$('#grid').addEventListener('pointerdown',e=>{const c=e.target.closest('.card');if(!c||e.button>0||e.target.closest('button,input,label,a,select,textarea,.swap,.cstep,.cadd'))return;pc=c;c.classList.add('prs')});['pointerup','pointercancel','dragstart','scroll'].forEach(t=>addEventListener(t,up,{passive:true,capture:true}))}{const z=$('#heroZh');let first=true;const zo=new IntersectionObserver(es=>{const e=es[0];if(first){first=false;if(e.isIntersecting){zo.disconnect();return}}if(e.isIntersecting){zo.disconnect();const b=document.querySelector('#picker [aria-pressed=true]');if(b&&!z.getAnimations({subtree:true}).length)writeZh(z,byId[b.dataset.id].zh,true)}},{threshold:.9});zo.observe(z)}{const g=$('#grid');let gw=g.clientWidth;new ResizeObserver(()=>{if(g.clientWidth!==gw){gw=g.clientWidth;lockRows(g)}}).observe(g);document.fonts&&document.fonts.ready.then(()=>{nat.clear();lockRows(g)})}/* background plate building waits until the intro is over, so nothing competes with it */const introEnd=window.__introEnd||Promise.resolve();introEnd.then(()=>setTimeout(()=>{warmOK=true;warmCards()},300));
/* modelled dishes load after the page is up; swap them in where they are showing */
if(gl)introEnd.then(()=>preload(B)).then(ids=>{if(!ids.length)return;modelGen++;for(const v of Object.values(cache))for(const k in v)if(ids.includes(k.split('|')[0]))delete v[k];for(const id of ids)modelForAsync('hero',id).then(m=>prep(heroR,heroS,heroCam,m)).then(()=>{if(hero.id===id)setHero(id)}).catch(()=>{});/* the cards keep their places; only their plates are swapped, built again in idle time */for(const c of cards)if(ids.includes(c.id)&&c.model){c.model=null;c.dirty=true}warmCards()});
/* the other hero plates are built and prepared on the graphics card in idle moments, one at a time, so picking one never stalls */
if(gl){const idle=window.requestIdleCallback||(f=>setTimeout(f,200));const q=D.filter(d=>d.model).map(d=>d.id).filter(id=>id!=='yuxiang');
const warm=()=>{const id=q.shift();if(!id)return;modelForAsync('hero',id,'',true).then(m=>m!==heroModel&&m!==hero.out?prep(heroR,heroS,heroCam,m):m).catch(()=>{}).finally(()=>idleP().then(warm))};
introEnd.then(()=>setTimeout(()=>idleP().then(warm),300))}

/* top bar: mark the section in view (a line 40% down the screen), drawing a zigzag under its link sized to the bold text */
{const links=[...document.querySelectorAll('header .bar nav a[href^="#"]')],mlinks=[...document.querySelectorAll('#mpanel nav a[href^="#"]')];const NS='http://www.w3.org/2000/svg';
const zig=a=>{if(a.closest('#mpanel'))a=a.querySelector('.mtx')||a;/* phone menu: under the English label */const w=Math.round(a.getBoundingClientRect().width-(parseFloat(getComputedStyle(a).paddingLeft)+parseFloat(getComputedStyle(a).paddingRight)));if(w<=0)return;/* hidden on phones */let sv=a.querySelector('.zz');if(!sv){sv=document.createElementNS(NS,'svg');sv.setAttribute('class','zz');sv.setAttribute('aria-hidden','true');const p=document.createElementNS(NS,'path');p.setAttribute('pathLength','1');sv.append(p);a.append(sv)}
const n=Math.max(2,Math.round(w/6)),st=w/n;let d='M0 4.5';for(let i=1;i<=n;i++)d+=` L${(i*st).toFixed(1)} ${i%2?1.5:4.5}`;sv.setAttribute('width',w);sv.setAttribute('viewBox',`0 0 ${w} 6`);sv.firstChild.setAttribute('d',d)};
const draw=()=>{links.forEach(zig);mlinks.forEach(zig)};(document.fonts?document.fonts.ready:Promise.resolve()).then(draw);addEventListener('resize',draw);
/* the phone menu is hidden until opened, so its zigzags are measured each time it opens */
{const mp=document.getElementById('mpanel');if(mp)new MutationObserver(()=>{if(!mp.hidden)mlinks.forEach(zig)}).observe(mp,{attributes:true,attributeFilter:['hidden']})}
const secs=links.map(a=>document.querySelector(a.getAttribute('href'))).filter(Boolean);let cur=null;
const mark=()=>{const y=innerHeight*.4;let on=null;for(const s of secs){const r=s.getBoundingClientRect();if(r.top<=y&&r.bottom>y)on=s}if(on===cur)return;cur=on;[...links,...mlinks].forEach(a=>{if(on&&a.getAttribute('href')==='#'+on.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})};
let q=0;addEventListener('scroll',()=>{if(!q)q=requestAnimationFrame(()=>{q=0;mark()})},{passive:true});mark()}

/* the top bar forms as the page scrolls: at the very top it is just the brand, links and order button on the page;
   once the page is scrolled a frosted island gathers around them in one eased move (see --hp in style.css) and melts back near the top */
/* search in the top bar: the magnifier grows into a field (src/search.js) */
mountSearch({D,ALG,SPICE,B,egp,esc,addItem,defOpt,openDish,whatsapp:WHATSAPP,still});
{const hd=document.querySelector('header');/* one eased change, not scrubbed by the wheel: past 40px it gathers, back within 12px of the top it melts (the gap stops it flickering at the edge) */
let qd=0;const hp=()=>{qd=0;const y=scrollY,on=hd.classList.contains('sh');if(!on&&y>40)hd.classList.add('sh');else if(on&&y<12)hd.classList.remove('sh')};
addEventListener('scroll',()=>{if(!qd){qd=1;requestAnimationFrame(hp)}},{passive:true});hp();
/* how far the island may draw in: the room between the centred links and whatever is beside them, less a little air (offsetLeft ignores transforms; the links are pulled back by half their width) */
const bar=hd.querySelector('.bar'),nv=bar.querySelector('nav'),br=bar.querySelector('.brand'),rt=bar.querySelector('.sek')||bar.querySelector('.themebtn')||bar.querySelector('.cartbtn');
const fit=()=>{if(getComputedStyle(nv).display==='none')return;const nl=nv.offsetLeft-nv.offsetWidth/2,L=nl-(br.offsetLeft+br.offsetWidth),R=rt.offsetLeft-(nl+nv.offsetWidth);bar.style.setProperty('--inmax',Math.max(0,Math.min(150,Math.min(L,R)-28))+'px')};
fit();addEventListener('resize',fit);(document.fonts?document.fonts.ready:Promise.resolve()).then(fit)}

/* ---------- deep links ----------
   /BaoDao/dish/<slug>/[?opt=k]  opens that dish's window (each has its own page at build, for link previews)
   /BaoDao/?bag=id.opt.q~id.q   offers a friend's order; nothing is added until Add to my bag */
function dishURL(id,o){return B+'dish/'+byId[id].slug+'/'+(o&&o!==defOpt(id)?'?opt='+o:'')}
function bagURL(){return B+'?bag='+cart.map(l=>[l.id,l.o,l.q].filter(x=>x!=='').join('.')).join('~')}
/* the phone's (or computer's) own share sheet; without one, the link is copied */
async function shareLink(url,title,text){if(navigator.share){try{await navigator.share({title,text,url});return}catch(e){if(e&&e.name==='AbortError')return}}
try{await navigator.clipboard.writeText(url);toast('Link copied')}catch(e){prompt('Copy this link',url)}}
/* the browser tab keeps one name, whichever dish is open (renaming it per dish confused the owner). Only a visit that arrives on a
   dish's own page starts with that dish's name, for search engines; it becomes the home name when the dish closes.
   Keep HOME the same as <title> in index.html */
{const HOME='Bao Dao 饱到 | Chinese food delivery in Alexandria, Egypt';let fromPop=false;
/* opening a dish adds a step to history, so Back (or a swipe back) closes it instead of leaving the site */
const sync=()=>{if(!dishDlg.open||!cur.id)return;const u=dishURL(cur.id,cur.o),st={dish:cur.id};
if(history.state&&history.state.dish)history.replaceState(st,'',u);else history.pushState(st,'',u)};
new MutationObserver(()=>{if(dishDlg.open&&!dishDlg.classList.contains('closing'))sync()}).observe(dishDlg,{attributes:true,attributeFilter:['open']});
dishDlg.addEventListener('click',e=>{if(e.target.closest('[data-o]'))sync()});
dishDlg.addEventListener('close',()=>{/* after the step back, so the home step gets the name too */setTimeout(()=>{if(!dishDlg.open)document.title=HOME},120);if(fromPop){fromPop=false;return}if(history.state&&history.state.dish)history.back()});
addEventListener('popstate',()=>{const s=history.state;if(s&&s.dish&&byId[s.dish]){if(!dishDlg.open)openDish(s.dish,false,null)}else if(dishDlg.open){fromPop=true;closeWin(dishDlg)}});
$('#dShare').onclick=()=>{const d=byId[cur.id];shareLink(dishURL(cur.id,cur.o),d.en+' | Bao Dao',d.en+' '+d.zh+' from Bao Dao')};

/* Share stays in the docked bar on phones (the plate thumbnail now docks at the left), so it is never hidden */
/* arriving on a link: read it, then put the address back to the home page underneath, so Back from the dish stays on the site */
const u=new URL(location.href),m=u.pathname.match(/\/dish\/([a-z0-9-]+)\/?$/),dId=m&&bySlug[m[1]],oK=u.searchParams.get('opt'),raw=u.searchParams.get('bag');
if(m||raw!==null)history.replaceState(null,'',B);
const later=f=>(window.__introEnd||Promise.resolve()).then(()=>setTimeout(f,dId?250:450));
if(dId)later(()=>{openDish(dId,false,null);const b=oK&&opt(dId,oK)&&dishDlg.querySelector('[data-o="'+oK+'"]');if(b)b.click()});
/* a shared order: only dishes and choices on today's menu, at today's prices */
const lines=(raw||'').split('~').slice(0,12).map(x=>{const p=x.split('.'),id=p[0];if(!byId[id])return null;const o=p.length>2?p[1]:'',q=Math.max(1,Math.min(20,parseInt(p[p.length-1])||1));
return{id,o:byId[id].opts?(opt(id,o)?o:defOpt(id)):'',q,n:''}}).filter(Boolean);
if(lines.length&&!dId){const sh=$('#shared');wireWin(sh);
const n=lines.reduce((s,l)=>s+l.q,0),t=lines.reduce((s,l)=>s+unit(l)*l.q,0);
$('#sBody').innerHTML=lines.map(l=>'<div class="ci"><img src="'+byId[l.id].th+'" alt=""><div class="cmain"><b>'+esc(lineName(l))+'</b><small>× '+l.q+'</small></div><span class="sp">'+egp(unit(l)*l.q)+'</span></div>').join('');
$('#sFoot').innerHTML='<div class="tot"><span>'+n+(n===1?' plate':' plates')+'</span><span>'+egp(t)+'</span></div><p class="fine">Plates are added to what is already in your bag. Prices are from today\'s menu.</p><button class="pill red full" id="sAdd">Add to my bag</button><div class="links"><button class="link" data-close>Just browse</button></div>';
$('#sAdd').onclick=()=>{for(const l of lines){const c=cart.find(x=>same(x,l.id,l.o,''));if(c)c.q=Math.min(20,c.q+l.q);else cart.push({...l})}save();
sh.addEventListener('close',()=>requestAnimationFrame(()=>openCart()),{once:true});closeWin(sh)};
later(()=>{openWin(sh,null,null);stagger([...$('#sBody').children,...$('#sFoot').children])})}}

/* ---------- theme: light or dark, the visitor's choice kept; the page crossfades between them ---------- */
{const H=document.documentElement,meta=document.querySelector('meta[name=theme-color]');
const paint=t=>{$('#themeBtn').setAttribute('aria-label',t==='dark'?'Switch to light mode':'Switch to dark mode');document.querySelectorAll('[data-theme-set]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.themeSet===t))};
const setTheme=t=>{if(H.dataset.theme===t)return;try{localStorage.setItem('bd-theme',t)}catch(e){}const go=()=>{H.dataset.theme=t;if(meta)meta.content=t==='dark'?'#141312':'#f8f6f3';paint(t)};if(document.startViewTransition&&!still){H.classList.add('tswitch');clearTimeout(H._ts);H._ts=setTimeout(()=>H.classList.remove('tswitch'),600);document.startViewTransition(go)}else go()};
paint(H.dataset.theme||'light');$('#themeBtn').onclick=()=>setTheme(H.dataset.theme==='dark'?'light':'dark');
document.querySelectorAll('[data-theme-set]').forEach(b=>b.onclick=()=>setTheme(b.dataset.themeSet));
/* follow the phone's setting while the visitor hasn't chosen */
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',e=>{try{if(localStorage.getItem('bd-theme'))return}catch(_){}H.dataset.theme=e.matches?'dark':'light';paint(H.dataset.theme)})}

/* ---------- phones: the chopsticks menu. The button's own circle grows into the panel (clip from its rect), links rise in ---------- */
{const btn=$('#mnav'),pn=$('#mpanel');let anim=null;
const rectClip=()=>{const b=btn.getBoundingClientRect(),p=pn.getBoundingClientRect();return 'inset(0px '+(p.right-b.right)+'px '+(p.height-b.height)+'px '+(b.left-p.left)+'px round 22px)'};/* the panel opens under the bar, so it grows from a button-sized pill on its top edge, right under the chopsticks */
const open=()=>{if(anim)anim.cancel();pn.hidden=false;btn.setAttribute('aria-expanded','true');btn.setAttribute('aria-label','Close menu');
if(!still){anim=pn.animate([{clipPath:rectClip()},{clipPath:'inset(0 0 0 0 round 30px)'}],{duration:520,easing:'cubic-bezier(.22,1,.36,1)'});[...pn.querySelectorAll('nav a,.mtheme')].forEach((el,i)=>el.animate([{opacity:0,transform:'translateY(10px)',filter:'blur(4px)'},{opacity:1,transform:'none',filter:'none'}],{duration:420,delay:120+i*60,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'}))}};
const close=()=>{if(pn.hidden)return;btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-label','Open menu');if(still){pn.hidden=true;return}
if(anim)anim.cancel();anim=pn.animate([{clipPath:'inset(0 0 0 0 round 30px)'},{clipPath:rectClip()}],{duration:260,easing:'cubic-bezier(.4,0,.6,1)'});anim.onfinish=()=>{pn.hidden=true;anim=null}};
btn.onclick=()=>pn.hidden?open():close();
pn.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(a){e.preventDefault();close();setTimeout(()=>{const h=a.getAttribute('href');scrollToTarget(h==='#top'?null:document.querySelector(h))},200)}});
addEventListener('keydown',e=>{if(e.key==='Escape')close()});/* while the theme crossfades, taps land on the page root: those are not taps outside the panel */
addEventListener('pointerdown',e=>{if(e.target===document.documentElement)return;if(!pn.hidden&&!pn.contains(e.target)&&!btn.contains(e.target))close()})}
