import * as THREE from 'three';
import {build,stageScene,renderer,fit} from './kit3d.js';
import '@fontsource/onest/400.css';import '@fontsource/onest/500.css';import '@fontsource/onest/600.css';import '@fontsource/onest/700.css';import '@fontsource/zhi-mang-xing/400.css';
import './style.css';

/* Kitchen WhatsApp number, international format, digits only. Example: 201012345678 */
const WHATSAPP = '';
const NOODLE_FEE = 20;
const D = [
{id:'yuxiang',en:'Yuxiang Chicken',zh:'鱼香鸡丝',price:310,base:'rice',meat:'Chicken 200 g',rec:true,spice:2,photo:'/photos/yuxiang-square.jpg',
desc:'Shredded chicken stir-fried with bell peppers, wood ear mushrooms, garlic and ginger in a sweet, sour and spicy yuxiang sauce.',n:[770,68,72,21],al:'Soy, wheat (gluten)'},
{id:'sweetsour',en:'Sweet & Sour Chicken',zh:'糖醋鸡块',price:229,base:'rice',meat:'Chicken 170 g',rec:true,spice:0,photo:'/photos/sweetsour-square.jpg',
desc:'Golden, crispy chicken pieces with pineapple, bell peppers and onions in a bright sweet and sour sauce.',n:[870,46,117,24],al:'Soy, wheat (gluten), egg, sesame'},
{id:'kungpao',en:'Kung Pao Chicken',zh:'宫保鸡丁',price:179,base:'rice',meat:'Chicken 170 g',rec:false,spice:2,photo:'/photos/kungpao-square.jpg',
desc:'Diced chicken stir-fried with crunchy peanuts, dried chilies and scallions in a savory, spicy Sichuan-style sauce.',n:[805,64,70,29],al:'Peanuts, soy, wheat (gluten)'},
{id:'lomein',en:'Chicken Lo Mein',zh:'鸡肉捞面',price:199,base:'noodles',meat:'Chicken 100 g',rec:false,spice:0,photo:'/photos/lomein-square.jpg',
desc:'Soft egg noodles tossed with tender chicken and fresh vegetables in a savory soy-based sauce.',n:[665,45,77,19],al:'Egg, soy, wheat (gluten)'},
{id:'hotcracker',en:'Bao Dao Hotcracker',zh:'饱到香辣脆鸡面',price:270,base:'noodles',meat:'Chicken 100 g',rec:false,spice:3,photo:'/photos/hotcracker-square.jpg',
desc:'Crispy chicken and stir-fried noodles with fresh vegetables, tossed in a bold sweet and spicy sauce with a fiery chili kick.',n:[870,37,112,31],al:'Egg, soy, wheat (gluten)'},
{id:'beijing',en:'Beijing Beef',zh:'北京牛肉',price:379,base:'rice',meat:'Beef 200 g',rec:false,spice:1,photo:'/photos/beijing-square.jpg',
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
function addItem(id,base,q){const l=cart.find(x=>x.id===id&&x.base===base);if(l)l.q+=q;else cart.push({id,base,q});save();toast(q+' × '+byId[id].en+' added')}
function save(){cart=cart.filter(l=>l.q>0);store.set('bd-cart',cart);const c=count();$('#count').textContent=c;$('#mbar').hidden=!c;$('#mbarTot').textContent=c+' items, '+egp(total());if(cartDlg.open)paintCart()}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),1800)}

$('#picker').innerHTML=D.map(d=>'<button data-id="'+d.id+'" aria-label="'+esc(d.en)+'" title="'+esc(d.en)+'"><img src="'+d.photo+'" alt=""></button>').join('');
$('#picker').onclick=e=>{const b=e.target.closest('button');if(b)setHero(b.dataset.id)};
$('#heroAdd').onclick=()=>addItem(hero.id,byId[hero.id].base,1);$('#heroMore').onclick=()=>openDish(hero.id,true);

const F=[['all','All',()=>true],['rice','With rice',d=>d.base==='rice'],['noodles','Noodles',d=>d.base==='noodles'],['spicy','Spicy',d=>d.spice>=2],['protein','High protein',d=>d.n[1]>=50]];let f='all';
function filters(){$('#filters').innerHTML=F.map(x=>'<button data-f="'+x[0]+'" aria-pressed="'+(x[0]===f)+'">'+x[1]+'</button>').join('')}
$('#filters').onclick=e=>{const b=e.target.closest('button');if(!b)return;f=b.dataset.f;filters();grid()};
const io=new IntersectionObserver(es=>es.forEach(en=>{const c=cards.find(c=>c.el===en.target);if(c){c.vis=en.isIntersecting;c.dirty=true}}),{rootMargin:'120px'});
function grid(){const fn=F.find(x=>x[0]===f)[2];const ds=D.filter(fn);io.disconnect();cards.length=0;
$('#grid').innerHTML=ds.length?ds.map(d=>'<article class="card" data-open="'+d.id+'" tabindex="0" aria-label="'+esc(d.en)+', '+egp(d.price)+'. Open details"><div class="top">'+(d.rec?'<div class="rec">Chef recommends</div>':'<div class="rec" style="visibility:hidden">.</div>')+
'<h3>'+esc(d.en)+'</h3><div class="zh">'+d.zh+'</div></div><div class="media'+(gl?'':' photo')+'">'+(gl?'<canvas width="'+CW+'" height="'+CH+'" aria-hidden="true"></canvas><button class="swap" data-swap aria-pressed="false">Real photo</button>':'')+'<img alt="Photo of '+esc(d.en)+' from our kitchen" loading="lazy" src="'+d.photo+'"></div>'+
'<div class="facts"><span><b>'+d.n[0]+'</b>kcal</span><span><b>'+d.n[1]+' g</b>protein</span><span><b>'+d.meat.split(' ')[1]+' g</b>'+d.meat.split(' ')[0].toLowerCase()+'</span><span><b>'+chili(d.spice)+'</b>spice</span></div>'+
'<div class="cfoot"><span class="price">'+egp(d.price)+'</span><button class="plus" data-add="'+d.id+'" aria-label="Add '+esc(d.en)+' to order">Add</button></div></article>').join('')
:'<p class="empty">No dishes match this filter.</p>';
if(gl)document.querySelectorAll('.card').forEach(el=>{const id=el.dataset.open,cv=el.querySelector('canvas');const c={el,id,ctx:cv.getContext('2d'),model:build(id),rot:id.length,vis:false,dirty:true};
el.onpointerenter=()=>c.hover=true;el.onpointerleave=()=>c.hover=false;cards.push(c);io.observe(el)})}
$('#grid').addEventListener('click',e=>{const sw=e.target.closest('[data-swap]');if(sw){e.stopPropagation();const m=sw.parentElement,on=!m.classList.contains('photo');m.classList.toggle('photo',on);sw.textContent=on?'3D model':'Real photo';sw.setAttribute('aria-pressed',on);const c=cards.find(c=>c.el===sw.closest('.card'));if(c){c.photo=on;c.dirty=true}return}const a=e.target.closest('[data-add]');if(a){e.stopPropagation();return addItem(a.dataset.add,byId[a.dataset.add].base,1)}const o=e.target.closest('[data-open]');if(o)openDish(o.dataset.open)});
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
'<div class="buy"><div class="step"><button data-q="-1" aria-label="Fewer">−</button><output id="dQ">1</output><button data-q="1" aria-label="More">+</button></div><button class="pill red" id="dAdd"></button></div>';
paintAdd();$('#dPhoto').src=d.photo;$('#dPhoto').alt='Photo of '+d.en+' from our kitchen';setView(!gl);
if(gl){if(dModel)dS.remove(dModel);dModel=build(id);dS.add(dModel);dish.rot=-.5;explodeT=0;explodeTo=apart?1:0;
labelsEl().innerHTML=dModel.userData.layers.map(l=>'<div class="lab" style="opacity:0"><i style="background:'+l.color+'"></i>'+esc(l.name)+'</div>').join('');paintToggle()}
else{$('#vseg').hidden=true}
dishDlg.showModal();if(gl)fit(dR,dCam,$('#view'))}
let dPhoto=false;function setView(p){dPhoto=p;$('#view').classList.toggle('isphoto',p);document.querySelectorAll('#vseg button').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.v==='photo')===p))}
$('#vseg').onclick=e=>{const b=e.target.closest('button');if(b)setView(b.dataset.v==='photo')};
function paintToggle(){$('#explode').textContent=explodeTo?'Put it together':'Take it apart'}
$('#explode').onclick=()=>{explodeTo=explodeTo?0:1;paintToggle()};
function paintAdd(){$('#dQ').textContent=cur.q;$('#dAdd').textContent='Add, '+egp(unit(cur)*cur.q)}
dishDlg.addEventListener('click',e=>{if(e.target===dishDlg||e.target.closest('[data-close]'))return dishDlg.close();
const b=e.target.closest('[data-b]');if(b){cur.base=b.dataset.b;dishDlg.querySelectorAll('[data-b]').forEach(x=>x.setAttribute('aria-pressed',x===b));paintAdd()}
const q=e.target.closest('[data-q]');if(q){cur.q=Math.max(1,Math.min(20,cur.q+ +q.dataset.q));paintAdd()}
if(e.target.id==='dAdd'){addItem(cur.id,cur.base,cur.q);dishDlg.close()}});

const cartDlg=$('#cart');let stage='items';const me=store.get('bd-me',null);
const openCart=()=>{stage='items';paintCart();cartDlg.showModal()};$('#openCart').onclick=openCart;$('#mbarBtn').onclick=openCart;
const lineName=l=>byId[l.id].en+(byId[l.id].base==='rice'?(l.base==='noodles'?' (noodles)':' (rice)'):'');
function paintCart(){const cb=$('#cBody'),cf=$('#cFoot');
if(!cart.length){$('#cTitle').textContent='Your order';cb.innerHTML='<p class="empty">Your order is empty. Add a dish from the menu to start.</p>';cf.innerHTML='<button class="pill red full" data-close>Browse the menu</button>';return}
if(stage==='items'){$('#cTitle').textContent='Your order';
cb.innerHTML=cart.map((l,i)=>'<div class="ci"><div><b>'+esc(lineName(l))+'</b><small>'+egp(unit(l))+' each</small></div><div class="step"><button data-i="'+i+'" data-d="-1" aria-label="Remove one">−</button><output>'+l.q+'</output><button data-i="'+i+'" data-d="1" aria-label="Add one">+</button></div></div>').join('');
cf.innerHTML='<div class="tot"><span>Subtotal</span><span>'+egp(total())+'</span></div><p class="fine">The kitchen confirms the delivery fee on WhatsApp.</p><button class="pill red full" id="toCheckout">Continue to delivery details</button>'}
else{$('#cTitle').textContent='Delivery details';const v=me||{};const inp=(id,lab,extra,val)=>'<label for="'+id+'">'+lab+'</label><input id="'+id+'" '+extra+' value="'+esc(val||'')+'"><div class="err" id="e-'+id+'"></div>';
cb.innerHTML='<form id="co" novalidate>'+inp('fn','Full name','autocomplete="name" required',v.fn)+inp('ph','Mobile number','type="tel" inputmode="tel" autocomplete="tel" placeholder="01X XXXX XXXX" required',v.ph)+
inp('ar','Area','autocomplete="address-level2" placeholder="Maadi, Sheikh Zayed, ..." required',v.ar)+inp('st','Street and building','autocomplete="street-address" required',v.st)+
'<div class="two"><div><label for="fl">Floor</label><input id="fl" value="'+esc(v.fl||'')+'"></div><div><label for="ap">Apartment</label><input id="ap" value="'+esc(v.ap||'')+'"></div></div>'+
'<label for="lm">Landmark (optional)</label><input id="lm" value="'+esc(v.lm||'')+'"><label for="nt">Notes for the kitchen (optional)</label><textarea id="nt" rows="2" placeholder="Allergies, less spicy, extra sauce"></textarea>'+
'<label class="chk"><input type="checkbox" id="rm" '+(me?'checked':'')+'> Remember my details on this device</label></form>';
cf.innerHTML='<div class="tot"><span>Subtotal</span><span>'+egp(total())+'</span></div><p class="fine">WhatsApp opens with your order. Nothing sends until you press send there.</p><a class="pill red full" id="send" target="_blank" rel="noopener" href="#">Send order on WhatsApp</a><button class="link" id="back">Back to order</button><button class="link" id="copy">Copy order text</button>'}}
cartDlg.addEventListener('click',e=>{if(e.target===cartDlg||e.target.closest('[data-close]'))return cartDlg.close();
const s=e.target.closest('[data-d]');if(s){cart[+s.dataset.i].q+= +s.dataset.d;save()}
if(e.target.id==='toCheckout'){stage='form';paintCart();$('#fn').focus()}
if(e.target.id==='back'){stage='items';paintCart()}
if(e.target.id==='send'){const m=check();if(!m){e.preventDefault();return}e.target.href='https://wa.me/'+WHATSAPP+'?text='+encodeURIComponent(m);setTimeout(()=>toast('Order opened in WhatsApp. Press send there.'),300)}
if(e.target.id==='copy'){const m=check();if(m)navigator.clipboard.writeText(m).then(()=>toast('Order copied'),()=>toast('Copy blocked. Use the WhatsApp button.'))}});
const val=id=>$('#'+id).value.trim().replace(/\s+/g,' ').slice(0,200);
function check(){const v={fn:val('fn'),ph:val('ph').replace(/[^\d+]/g,''),ar:val('ar'),st:val('st'),fl:val('fl'),ap:val('ap'),lm:val('lm')};
const errs={fn:v.fn.length<2?'Enter your name.':'',ph:/^(\+?20|0)?1[0125]\d{8}$/.test(v.ph)?'':'Enter an Egyptian mobile number, for example 01012345678.',ar:v.ar?'':'Enter your area.',st:v.st?'':'Enter your street and building.'};
let first;for(const k in errs){$('#e-'+k).textContent=errs[k];$('#'+k).setAttribute('aria-invalid',!!errs[k]);if(errs[k]&&!first)first=k}
if(first){$('#'+first).focus();return null}
if($('#rm').checked)store.set('bd-me',v);else store.del('bd-me');
const ref='BD-'+new Date().toISOString().slice(5,10).replace('-','')+'-'+Math.floor(1000+Math.random()*9000);
const addr=[v.st,v.fl&&'Floor '+v.fl,v.ap&&'Apt '+v.ap,v.ar].filter(Boolean).join(', ');
return['Hi Bao Dao, I would like to order:','Order ref: '+ref,'',...cart.map((l,i)=>(i+1)+') '+l.q+' x '+lineName(l)+' = '+egp(unit(l)*l.q)),'','Subtotal: '+egp(total()),'Delivery fee: please confirm','',
'Name: '+v.fn,'Phone: '+v.ph,'Address: '+addr,v.lm?'Landmark: '+v.lm:null,val('nt')?'Notes: '+val('nt').slice(0,300):null].filter(x=>typeof x==='string').join('\n')}

filters();
if(gl){try{initGL();new IntersectionObserver(es=>heroVisible=es[0].isIntersecting).observe($('#heroStage'));setHero('yuxiang');requestAnimationFrame(loop)}catch(err){console.error(err);gl=false;$('#heroStage').style.display='none'}}
else{$('#heroStage').innerHTML='<img alt="" src="'+byId.yuxiang.photo+'" style="height:100%;border-radius:28px">';setPick('yuxiang')}
grid();save();
