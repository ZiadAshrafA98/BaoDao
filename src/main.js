import * as THREE from 'three';
import {build,stageScene,renderer,fit,preload} from './kit3d.js';
import {tick,blurSwap,seg,stagger,openWin,closeWin,wireWin,collapse,still} from './motion.js';
import '@fontsource/onest/400.css';import '@fontsource/onest/500.css';import '@fontsource/onest/600.css';import '@fontsource/onest/700.css';import '@fontsource/zhi-mang-xing/400.css';
import './style.css';

/* Kitchen WhatsApp number, international format, digits only. Example: 201012345678 */
const WHATSAPP = '201120776630';
const NOODLE_FEE = 20;
const B=import.meta.env.BASE_URL;/* site root, so photos load under /BaoDao/ on GitHub Pages */
const D = [
{id:'yuxiang',en:'Yuxiang Chicken',zh:'鱼香鸡丝',price:310,base:'rice',meat:'Chicken 200 g',rec:true,spice:2,photo:B+'photos/yuxiang-square.jpg',
desc:'Shredded chicken stir-fried with bell peppers, wood ear mushrooms, garlic and ginger in a sweet, sour and spicy yuxiang sauce.',n:[770,68,72,21],al:'Soy, wheat (gluten)'},
{id:'sweetsour',en:'Sweet & Sour Chicken',zh:'糖醋鸡块',price:229,base:'rice',meat:'Chicken 170 g',rec:true,spice:0,photo:B+'photos/sweetsour-square.jpg',
desc:'Golden, crispy chicken pieces with pineapple, bell peppers and onions in a bright sweet and sour sauce.',n:[870,46,117,24],al:'Soy, wheat (gluten), egg, sesame'},
{id:'kungpao',en:'Kung Pao Chicken',zh:'宫保鸡丁',price:179,base:'rice',meat:'Chicken 170 g',rec:false,spice:2,photo:B+'photos/kungpao-square.jpg',
desc:'Diced chicken stir-fried with crunchy peanuts, dried chilies and scallions in a savory, spicy Sichuan-style sauce.',n:[805,64,70,29],al:'Peanuts, soy, wheat (gluten)'},
{id:'lomein',en:'Chicken Lo Mein',zh:'鸡肉捞面',price:199,base:'noodles',meat:'Chicken 100 g',rec:false,spice:0,photo:B+'photos/lomein-square.jpg',
desc:'Soft egg noodles tossed with tender chicken and fresh vegetables in a savory soy-based sauce.',n:[665,45,77,19],al:'Egg, soy, wheat (gluten)'},
{id:'hotcracker',en:'Bao Dao Hotcracker',zh:'饱到香辣脆鸡面',price:270,base:'noodles',meat:'Chicken 100 g',rec:false,spice:3,photo:B+'photos/hotcracker-square.jpg',
desc:'Crispy chicken and stir-fried noodles with fresh vegetables, tossed in a bold sweet and spicy sauce with a fiery chili kick.',n:[870,37,112,31],al:'Egg, soy, wheat (gluten)'},
{id:'beijing',en:'Beijing Beef',zh:'北京牛肉',price:379,base:'rice',meat:'Beef 200 g',rec:false,spice:1,photo:B+'photos/beijing-square.jpg',
desc:'Crispy beef strips tossed with onions and bell peppers in a sweet, tangy, mildly spicy sauce.',n:[975,52,120,30],al:'Soy, wheat (gluten), egg, sesame'}];
const byId=Object.fromEntries(D.map(d=>[d.id,d]));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

function spinner(el,o){let down=null;o.vel=0;
el.addEventListener('pointerdown',e=>{down={x:e.clientX,rot:o.rot};el.setPointerCapture(e.pointerId)});
el.addEventListener('pointermove',e=>{if(!down)return;o.rot=down.rot+(e.clientX-down.x)*.012;o.vel=e.movementX*.012;o.held=true});
const up=()=>{down=null;o.held=false};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)}
let gl=true;try{const c=document.createElement('canvas');gl=!!c.getContext('webgl2')}catch(e){gl=false}

/* hero */
const hero={rot:-.4,id:'yuxiang'};let heroR,heroS,heroCam,heroModel;
const models={};const modelFor=id=>models[id]||(models[id]=build(id));
function setHero(id){setPick(id);if(!gl){const im=document.querySelector('#heroStage img');if(im)im.src=byId[id].photo;return}if(heroModel)heroS.remove(heroModel);heroModel=modelFor(id);heroS.add(heroModel);hero.drop=1}
function setPick(id){hero.id=id;$('#heroPrice').textContent=egp(byId[id].price);$('#heroName').textContent=byId[id].en;$('#heroZh').textContent=byId[id].zh;document.querySelectorAll('#picker button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===id))}
/* cards: one offscreen renderer draws each card on demand, and keeps turning only the hovered one */
const CW=760,CH=640;let cardR,cardS,cardCam;const cards=[];
/* dish sheet */
let dR,dS,dCam,dModel,dish={rot:0},explodeT=0,explodeTo=0;
const labelsEl=()=>document.getElementById('labels');
function initGL(){
heroS=stageScene();heroCam=new THREE.PerspectiveCamera(28,1,.1,50);heroCam.position.set(0,3.3,5.2);heroCam.lookAt(0,.08,0);heroCam.userData={base:heroCam.position.clone(),target:new THREE.Vector3(0,.08,0),minAspect:1.55};
heroR=renderer(document.getElementById('heroCanvas'),heroS,heroCam);spinner(document.getElementById('heroCanvas'),hero);
new ResizeObserver(()=>fit(heroR,heroCam,document.getElementById('heroStage'))).observe(document.getElementById('heroStage'));
cardS=stageScene();cardCam=new THREE.PerspectiveCamera(27,CW/CH,.1,50);cardCam.position.set(0,3.5,5.5);cardCam.lookAt(0,.2,0);
const oc=document.createElement('canvas');oc.width=CW;oc.height=CH;cardR=renderer(oc,cardS,cardCam);cardR.setPixelRatio(1);cardR.setSize(CW,CH,false);
dS=stageScene();dCam=new THREE.PerspectiveCamera(30,1,.1,50);dCam.userData.minAspect=1.2;dR=renderer(document.getElementById('dCanvas'),dS,dCam);spinner(document.getElementById('dCanvas'),dish);
new ResizeObserver(()=>fit(dR,dCam,document.getElementById('view'))).observe(document.getElementById('view'))}
const v3=new THREE.Vector3(),camA={p:new THREE.Vector3(0,3.6,6),t:new THREE.Vector3(0,.2,0)},camB={p:new THREE.Vector3(0,3.4,7.4),t:new THREE.Vector3(0,1.3,0)};
let last=performance.now(),heroVisible=true;
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;
if(heroVisible&&!(dishDlg.open||cartDlg.open)){if(!hero.held){hero.rot+=reduce?0:dt*.2+hero.vel;hero.vel*=.92}heroModel.rotation.y=hero.rot;hero.drop=Math.max(0,hero.drop-dt*2.4);
heroModel.position.y=.25*hero.drop*hero.drop;heroR.draw()}
for(const c of cards){if(!c.vis||c.photo||!(c.dirty||c.hover&&!reduce))continue;c.dirty=false;if(c.hover)c.rot+=dt*.9;c.model.rotation.y=c.rot;cardS.add(c.model);cardR.draw();cardS.remove(c.model);
c.ctx.clearRect(0,0,CW,CH);c.ctx.drawImage(cardR.domElement,0,0);break}
if(dishDlg.open&&dModel&&!dPhoto){explodeT+=(explodeTo-explodeT)*Math.min(1,dt*5);if(!dish.held){dish.rot+=reduce?0:dt*.18+dish.vel;dish.vel*=.92}dModel.rotation.y=dish.rot;
const e=explodeT*explodeT*(3-2*explodeT);for(const l of dModel.userData.layers)l.obj.position.y=l.lift*e;
dCam.position.lerpVectors(camA.p,camB.p,e).multiplyScalar(dCam.userData.k||1);v3.lerpVectors(camA.t,camB.t,e);dCam.lookAt(v3);dR.draw();placeLabels(e)}
requestAnimationFrame(loop)}
function placeLabels(e){const el=labelsEl(),W=el.clientWidth,H=el.clientHeight;dModel.updateMatrixWorld();
dModel.userData.layers.forEach((l,i)=>{const lab=el.children[i];if(!lab)return;lab.style.opacity=e>.5?1:0;
const box=new THREE.Box3().setFromObject(l.obj);const c=box.getCenter(v3);c.x=box.max.x;const p=c.project(dCam);
lab.style.transform='translate('+Math.round(Math.min(W-lab.offsetWidth-8,(p.x*.5+.5)*W+14))+'px,'+Math.round((-p.y*.5+.5)*H-12)+'px)'})}

/* ---------- app ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const egp=n=>n.toLocaleString('en-US')+' EGP';
const chili=n=>n?'<span class="chili" aria-label="Spice '+n+' of 3">'+'●'.repeat(n)+'<s>'+'●'.repeat(3-n)+'</s></span>':'Mild';
const store={get(k,f){try{return JSON.parse(localStorage.getItem(k))??f}catch(e){return f}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
let cart=store.get('bd-cart',[]).filter(l=>byId[l.id]);
const unit=l=>byId[l.id].price+(l.base==='noodles'&&byId[l.id].base==='rice'?NOODLE_FEE:0);
const total=()=>cart.reduce((s,l)=>s+unit(l)*l.q,0),count=()=>cart.reduce((s,l)=>s+l.q,0);
function addItem(id,base,q){const l=cart.find(x=>x.id===id&&x.base===base);if(l)l.q+=q;else cart.push({id,base,q});save();toast(q+' × '+byId[id].en+' added');
const b=$('#count');if(!still)b.animate([{scale:1},{scale:1.28},{scale:1}],{duration:460,easing:'cubic-bezier(.34,1.56,.64,1)'})}
/* persist, then update every number in place so it rolls instead of re-rendering */
function save(){cart=cart.filter(l=>l.q>0);store.set('bd-cart',cart);const c=count();tick($('#count'),c);
const mb=$('#mbar');mb.classList.toggle('on',!!c);mb.inert=!c;tick($('#mbarTot'),egp(total()));blurSwap($('#mbarN'),c===1?'1 item':c+' items')}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.remove('on');void t.offsetWidth;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),1900)}
/* a pressed Add button says Added for a moment, then goes back */
function confirmBtn(b,txt){const lab=b.querySelector('.bl')||b;blurSwap(lab,txt);b.classList.add('done');clearTimeout(b._t);b._t=setTimeout(()=>{blurSwap(lab,b.dataset.label);b.classList.remove('done')},1300)}

$('#picker').innerHTML=D.map(d=>'<button data-id="'+d.id+'" aria-label="'+esc(d.en)+'" title="'+esc(d.en)+'"><img src="'+d.photo+'" alt=""></button>').join('');
$('#picker').onclick=e=>{const b=e.target.closest('button');if(b)setHero(b.dataset.id)};
$('#heroAdd').onclick=e=>{addItem(hero.id,byId[hero.id].base,1);confirmBtn(e.currentTarget,'Added')};$('#heroMore').onclick=()=>openDish(hero.id,true);

const F=[['all','All',()=>true],['rice','With rice',d=>d.base==='rice'],['noodles','Noodles',d=>d.base==='noodles'],['spicy','Spicy',d=>d.spice>=2],['protein','High protein',d=>d.n[1]>=50]];let f='all';
function filters(){$('#filters').innerHTML=F.map(x=>'<button data-f="'+x[0]+'" aria-pressed="'+(x[0]===f)+'">'+x[1]+'</button>').join('')}
$('#filters').onclick=e=>{const b=e.target.closest('button');if(!b)return;f=b.dataset.f;filters();grid()};
const io=new IntersectionObserver(es=>es.forEach(en=>{const c=cards.find(c=>c.el===en.target);if(c){c.vis=en.isIntersecting;c.dirty=true}}),{rootMargin:'120px'});
function grid(){const fn=F.find(x=>x[0]===f)[2];const ds=D.filter(fn);io.disconnect();cards.length=0;
$('#grid').innerHTML=ds.length?ds.map(d=>'<article class="card" data-open="'+d.id+'" tabindex="0" aria-label="'+esc(d.en)+', '+egp(d.price)+'. Open details"><div class="top">'+(d.rec?'<div class="rec">Chef recommends</div>':'<div class="rec" style="visibility:hidden">.</div>')+
'<h3>'+esc(d.en)+'</h3><div class="zh">'+d.zh+'</div></div><div class="media'+(gl?'':' photo')+'">'+(gl?'<canvas width="'+CW+'" height="'+CH+'" aria-hidden="true"></canvas><button class="swap" data-swap aria-pressed="false">Real photo</button>':'')+'<img alt="Photo of '+esc(d.en)+' from our kitchen" loading="lazy" src="'+d.photo+'"></div>'+
'<div class="facts"><span><b>'+d.n[0]+'</b>kcal</span><span><b>'+d.n[1]+' g</b>protein</span><span><b>'+d.meat.split(' ')[1]+' g</b>'+d.meat.split(' ')[0].toLowerCase()+'</span><span><b>'+chili(d.spice)+'</b>spice</span></div>'+
'<div class="cfoot"><span class="price">'+egp(d.price)+'</span><button class="plus" data-add="'+d.id+'" aria-label="Add '+esc(d.en)+' to order" data-label="Add"><span class="bl bs">Add</span></button></div></article>').join('')
:'<p class="empty">No dishes match this filter.</p>';
if(gl)document.querySelectorAll('.card').forEach(el=>{const id=el.dataset.open,cv=el.querySelector('canvas');const c={el,id,ctx:cv.getContext('2d'),model:build(id),rot:id.length,vis:false,dirty:true};
el.onpointerenter=()=>c.hover=true;el.onpointerleave=()=>c.hover=false;cards.push(c);io.observe(el)})}
$('#grid').addEventListener('click',e=>{const sw=e.target.closest('[data-swap]');if(sw){e.stopPropagation();const m=sw.parentElement,on=!m.classList.contains('photo');m.classList.toggle('photo',on);blurSwap(sw,on?'3D model':'Real photo');sw.setAttribute('aria-pressed',on);const c=cards.find(c=>c.el===sw.closest('.card'));if(c){c.photo=on;c.dirty=true}return}const a=e.target.closest('[data-add]');if(a){e.stopPropagation();addItem(a.dataset.add,byId[a.dataset.add].base,1);return confirmBtn(a,'Added')}const o=e.target.closest('[data-open]');if(o)openDish(o.dataset.open)});
$('#grid').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('.card'))openDish(e.target.dataset.open)});

const dishDlg=$('#dish');let cur={};
function openDish(id,apart){const d=byId[id];cur={id,base:d.base,q:1};
const kc=[d.n[1]*4,d.n[2]*4,d.n[3]*9],kt=kc.reduce((a,b)=>a+b,0),share=kc.map(v=>Math.round(v/kt*100));
const macro=(k,name,g,i)=>'<div class="tile m-'+k+'"><span class="lbl"><i></i>'+name+'</span><b>'+g+'<small> g</small></b><span class="sub">'+share[i]+'% of calories</span></div>';
const SP=['Not spicy','Mild','Medium','Hot'],al=d.al.split(', ');
$('#side').innerHTML=(d.rec?'<div class="rec">Chef recommends</div>':'')+'<h2 id="dName">'+esc(d.en)+'</h2><div class="zh">'+d.zh+'</div><p>'+esc(d.desc)+'</p>'+
'<div class="bento">'+
'<div class="tile cal"><span class="lbl">Calories per plate</span><b>'+d.n[0]+'<small> kcal</small></b>'+
'<div class="split" role="img" aria-label="Calories come '+share[0]+'% from protein, '+share[1]+'% from carbohydrates, '+share[2]+'% from fat">'+['p','c','f'].map((k,i)=>'<i class="m-'+k+'" style="flex:'+share[i]+'"></i>').join('')+'</div></div>'+
'<div class="tile spice"><span class="lbl">Spice</span><b class="chilis" aria-hidden="true">'+'<i class="on"></i>'.repeat(d.spice)+'<i></i>'.repeat(3-d.spice)+'</b><span class="sub">'+SP[d.spice]+'</span></div>'+
macro('p','Protein',d.n[1],0)+macro('c','Carbs',d.n[2],1)+macro('f','Fat',d.n[3],2)+
'<div class="tile"><span class="lbl">'+esc(d.meat.split(' ')[0])+'</span><b>'+d.meat.split(' ')[1]+'<small> g</small></b><span class="sub">per plate</span></div>'+
'<div class="tile al"><span class="lbl">Contains</span><p>'+al.map(a=>/peanut/i.test(a)?'<strong>'+esc(a)+'</strong>':esc(a)).join(', ')+'</p></div>'+
'</div><p class="fine">Estimates per plate. Ask the kitchen to confirm allergens before you order.</p>'+
(d.base==='rice'?'<div class="seg" role="group" aria-label="Choose a base"><button data-b="rice" aria-pressed="true">Steamed rice</button><button data-b="noodles" aria-pressed="false">Noodles +'+NOODLE_FEE+' EGP</button></div>':'')+
'<div class="buy"><div class="step"><button data-q="-1" aria-label="Fewer">−</button><output id="dQ" class="tk"></output><button data-q="1" aria-label="More">+</button></div><button class="pill red" id="dAdd">Add<span class="tk" id="dAddP"></span></button></div>';
paintAdd();$('#dPhoto').src=d.photo;$('#dPhoto').alt='Photo of '+d.en+' from our kitchen';setView(!gl);
if(gl){if(dModel)dS.remove(dModel);dModel=build(id);dS.add(dModel);dish.rot=-.5;explodeT=0;explodeTo=apart?1:0;
labelsEl().innerHTML=dModel.userData.layers.map(l=>'<div class="lab" style="opacity:0"><i style="background:'+l.color+'"></i>'+esc(l.name)+'</div>').join('');paintToggle()}
else{$('#vseg').hidden=true}
openWin(dishDlg);if(gl)fit(dR,dCam,$('#view'));seg($('#side .seg'),false);seg($('#vseg'),false);stagger($('#side').children)}
let dPhoto=false;function setView(p,anim){dPhoto=p;$('#view').classList.toggle('isphoto',p);document.querySelectorAll('#vseg button').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.v==='photo')===p));seg($('#vseg'),anim)}
$('#vseg').onclick=e=>{const b=e.target.closest('button');if(b&&b.getAttribute('aria-pressed')!=='true')setView(b.dataset.v==='photo',true)};
function paintToggle(){blurSwap($('#explode'),explodeTo?'Put it together':'Take it apart')}
$('#explode').onclick=()=>{explodeTo=explodeTo?0:1;paintToggle()};
function paintAdd(){tick($('#dQ'),cur.q);tick($('#dAddP'),egp(unit(cur)*cur.q));const st=$('#side .step').children;st[0].disabled=cur.q<=1;st[2].disabled=cur.q>=20}
wireWin(dishDlg);
dishDlg.addEventListener('click',e=>{
const b=e.target.closest('[data-b]');if(b&&b.getAttribute('aria-pressed')!=='true'){cur.base=b.dataset.b;dishDlg.querySelectorAll('[data-b]').forEach(x=>x.setAttribute('aria-pressed',x===b));seg(b.parentElement,true);paintAdd()}
const q=e.target.closest('[data-q]');if(q){cur.q=Math.max(1,Math.min(20,cur.q+ +q.dataset.q));paintAdd()}
if(e.target.closest('#dAdd')){addItem(cur.id,cur.base,cur.q);closeWin(dishDlg)}});

const cartDlg=$('#cart');let stage='items',tried=false;const me=store.get('bd-me',null);wireWin(cartDlg);
const openCart=e=>{stage='items';tried=false;paintCart();openWin(cartDlg,e&&e.currentTarget);stagger([...$('#cBody').children,...$('#cFoot').children])};$('#openCart').onclick=openCart;$('#mbarBtn').onclick=openCart;
const lineName=l=>byId[l.id].en+(byId[l.id].base==='rice'?(l.base==='noodles'?' (noodles)':' (rice)'):'');
const BIN='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
const minus=l=>l.q>1?'<span aria-hidden="true">−</span>':BIN;
/* the minus button turns into a bin at one, so removing a dish is the same gesture */
function paintLine(row,l){tick(row.querySelector('output'),l.q);const m=row.querySelector('[data-d="-1"]');
if((l.q>1)!==(m.dataset.k==='1')){m.dataset.k=l.q>1?'1':'0';m.innerHTML=minus(l);m.setAttribute('aria-label',l.q>1?'Remove one':'Remove '+lineName(l));if(!still)m.firstChild.animate([{opacity:0,scale:.6},{opacity:1,scale:1}],{duration:320,easing:'cubic-bezier(.34,1.56,.64,1)'})}
row.querySelector('[data-d="1"]').disabled=l.q>=20;tick(row.querySelector('.lt'),egp(unit(l)*l.q))}
function paintCart(){const cb=$('#cBody'),cf=$('#cFoot');
if(!cart.length){blurSwap($('#cTitle'),'Your order');cb.innerHTML='<div class="empty"><b>Your order is empty.</b><span>Add a dish from the menu to start.</span></div>';cf.innerHTML='<button class="pill red full" data-close>Browse the menu</button>';return}
if(stage==='items'){blurSwap($('#cTitle'),'Your order');
cb.innerHTML=cart.map(l=>'<div class="ci" data-row="'+l.id+'|'+l.base+'"><img src="'+byId[l.id].photo+'" alt=""><div><b>'+esc(lineName(l))+'</b><small class="tk lt"></small></div><div class="step"><button data-d="-1" data-k="'+(l.q>1?1:0)+'" aria-label="'+(l.q>1?'Remove one':'Remove '+esc(lineName(l)))+'">'+minus(l)+'</button><output class="tk"></output><button data-d="1" aria-label="Add one">+</button></div></div>').join('');
cb.querySelectorAll('.ci').forEach((r,i)=>paintLine(r,cart[i]));
cf.innerHTML='<div class="tot"><span>Subtotal</span><span class="tk" id="sub"></span></div><p class="fine">The kitchen confirms the delivery fee on WhatsApp.</p><button class="pill red full" id="toCheckout">Continue to delivery details</button>';tick($('#sub'),egp(total()))}
else{blurSwap($('#cTitle'),'Delivery details');const v=me||{};
const inp=(id,lab,extra,val)=>'<div class="fld"><input id="'+id+'" placeholder=" " '+extra+' value="'+esc(val||'')+'"><label for="'+id+'">'+lab+'</label></div><div class="err" id="e-'+id+'"><span class="bs" aria-live="polite"></span></div>';
cb.innerHTML='<form id="co" novalidate>'+inp('fn','Full name','autocomplete="name" required',v.fn)+inp('ph','Mobile number','type="tel" inputmode="tel" autocomplete="tel" required',v.ph)+
inp('ar','Area, for example Maadi','autocomplete="address-level2" required',v.ar)+inp('st','Street and building','autocomplete="street-address" required',v.st)+
'<div class="two"><div>'+inp('fl','Floor','inputmode="numeric"',v.fl)+'</div><div>'+inp('ap','Apartment','',v.ap)+'</div></div>'+
inp('lm','Landmark (optional)','',v.lm)+'<div class="fld"><textarea id="nt" rows="2" placeholder=" "></textarea><label for="nt">Notes for the kitchen (optional)</label></div>'+
'<label class="sw"><span>Remember my details on this device</span><input type="checkbox" role="switch" id="rm" '+(me?'checked':'')+'><i aria-hidden="true"></i></label></form>';
cf.innerHTML='<div class="tot"><span>Subtotal</span><span class="tk" id="sub"></span></div><p class="fine">WhatsApp opens with your order. Nothing sends until you press send there.</p><a class="pill red full" id="send" target="_blank" rel="noopener" href="#">Send order on WhatsApp</a><div class="links"><button class="link" id="back">Back to order</button><button class="link" id="copy" data-label="Copy order text"><span class="bl bs">Copy order text</span></button></div>';tick($('#sub'),egp(total()))}}
/* switching between the order and the form: the old content fades out first, then the new one rises in */
function goStage(to){if(stage===to)return;const cb=$('#cBody'),cf=$('#cFoot');
const swap=()=>{stage=to;paintCart();cb.scrollTop=0;stagger([...cb.querySelectorAll('.ci,.fld,.two,.sw,.empty'),...cf.children]);if(to==='form')setTimeout(()=>{const f=$('#fn');if(f)f.focus({preventScroll:true})},still?0:260)};
if(still)return swap();
Promise.all([cb,cf].map(el=>el.animate([{opacity:1},{opacity:0}],{duration:140,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'}).finished)).then(()=>{swap();[cb,cf].forEach(el=>el.getAnimations().forEach(a=>a.cancel()))})}
cartDlg.addEventListener('click',e=>{
const s=e.target.closest('[data-d]');if(s&&!s.disabled){const row=s.closest('.ci'),[id,base]=row.dataset.row.split('|'),l=cart.find(x=>x.id===id&&x.base===base);if(!l)return;l.q=Math.min(20,l.q+ +s.dataset.d);
if(l.q<=0){s.disabled=true;collapse(row,()=>{save();if(!cart.length){paintCart();stagger([...$('#cBody').children,...$('#cFoot').children])}else{row.remove();tick($('#sub'),egp(total()))}});return}
save();paintLine(row,l);tick($('#sub'),egp(total()))}
if(e.target.id==='toCheckout')goStage('form');
if(e.target.id==='back')goStage('items');
const snd=e.target.closest('#send');if(snd){const m=check();if(!m){e.preventDefault();return}snd.href='https://wa.me/'+WHATSAPP+'?text='+encodeURIComponent(m);setTimeout(()=>toast('Order opened in WhatsApp. Press send there.'),300)}
const cp=e.target.closest('#copy');if(cp){const m=check();if(m)navigator.clipboard.writeText(m).then(()=>{confirmBtn(cp,'Copied');toast('Order copied')},()=>toast('Copy blocked. Use the WhatsApp button.'))}});
/* after the first try, each field re-checks as you type, and its message melts away once it is right */
cartDlg.addEventListener('input',e=>{if(tried&&e.target.matches('#co input'))check(true)});
const val=id=>$('#'+id).value.trim().replace(/\s+/g,' ').slice(0,200);
function check(quiet){if(!quiet)tried=true;const v={fn:val('fn'),ph:val('ph').replace(/[^\d+]/g,''),ar:val('ar'),st:val('st'),fl:val('fl'),ap:val('ap'),lm:val('lm')};
const errs={fn:v.fn.length<2?'Enter your name.':'',ph:/^(\+?20|0)?1[0125]\d{8}$/.test(v.ph)?'':'Enter an Egyptian mobile number, for example 01012345678.',ar:v.ar?'':'Enter your area.',st:v.st?'':'Enter your street and building.'};
let first;for(const k in errs){const box=$('#e-'+k);box.classList.toggle('on',!!errs[k]);if(errs[k])blurSwap(box.firstChild,errs[k]);$('#'+k).setAttribute('aria-invalid',!!errs[k]);if(errs[k]&&!first)first=k}
if(first){if(!quiet){const f=$('#'+first);f.focus();if(!still)f.parentElement.animate([{translate:'0'},{translate:'-6px'},{translate:'5px'},{translate:'-3px'},{translate:'0'}],{duration:320,easing:'ease-out'})}return null}
if(quiet)return null;
if($('#rm').checked)store.set('bd-me',v);else store.del('bd-me');
const ref='BD-'+new Date().toISOString().slice(5,10).replace('-','')+'-'+Math.floor(1000+Math.random()*9000);
const addr=[v.st,v.fl&&'Floor '+v.fl,v.ap&&'Apt '+v.ap,v.ar].filter(Boolean).join(', ');
return['Hi Bao Dao, I would like to order:','Order ref: '+ref,'',...cart.map((l,i)=>(i+1)+') '+l.q+' x '+lineName(l)+' = '+egp(unit(l)*l.q)),'','Subtotal: '+egp(total()),'Delivery fee: please confirm','',
'Name: '+v.fn,'Phone: '+v.ph,'Address: '+addr,v.lm?'Landmark: '+v.lm:null,val('nt')?'Notes: '+val('nt').slice(0,300):null].filter(x=>typeof x==='string').join('\n')}

filters();
if(gl){try{initGL();new IntersectionObserver(es=>heroVisible=es[0].isIntersecting).observe($('#heroStage'));setHero('yuxiang');requestAnimationFrame(loop)}catch(err){console.error(err);gl=false;$('#heroStage').style.display='none'}}
else{$('#heroStage').innerHTML='<img alt="" src="'+byId.yuxiang.photo+'" style="height:100%;border-radius:28px">';setPick('yuxiang')}
grid();save();
/* modelled dishes load after the page is up; swap them in where they are showing */
if(gl)preload(B).then(ids=>{if(!ids.length)return;for(const id of ids)delete models[id];if(ids.includes(hero.id))setHero(hero.id);grid()});
