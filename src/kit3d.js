/* 3D plates. Procedural food built to read like a studio photo:
   pieces stack on each other (no floating confetti), each piece gets baked contact shading,
   sauces are glossy beds, rice is a molded dome with grains lying along it, noodles tangle into nests.
   Rendered directly (no post chain) so it works on integrated GPUs and phones. */
import * as THREE from 'three';
import {unzlibSync} from 'three/addons/libs/fflate.module.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import HDRI from './hdri.js';

export function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* ---------- noise ---------- */
const HN=new Float32Array(4096);{const r=rng(7);for(let i=0;i<4096;i++)HN[i]=r()}
const hsh=(x,y)=>HN[((x*73856093)^(y*19349663))&4095];
const h3=(x,y,z)=>HN[((x*73856093)^(y*19349663)^(z*83492791))&4095];
const sm=t=>t*t*(3-2*t);
function vn(u,v,px,py){const x=u*px,y=v*py,xi=Math.floor(x),yi=Math.floor(y),sx=sm(x-xi),sy=sm(y-yi);
const a=hsh(xi%px,yi%py),b=hsh((xi+1)%px,yi%py),c=hsh(xi%px,(yi+1)%py),d=hsh((xi+1)%px,(yi+1)%py);return a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy}
function fbm(u,v,px,py,o=5){let s=0,a=.5,n=0;for(let i=0;i<o;i++){s+=a*vn(u,v,px,py);n+=a;a*=.5;px*=2;py*=2}return s/n}
function n3(x,y,z){const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),fx=sm(x-xi),fy=sm(y-yi),fz=sm(z-zi);
const l=(a,b,t)=>a+(b-a)*t;
return l(l(l(h3(xi,yi,zi),h3(xi+1,yi,zi),fx),l(h3(xi,yi+1,zi),h3(xi+1,yi+1,zi),fx),fy),l(l(h3(xi,yi,zi+1),h3(xi+1,yi,zi+1),fx),l(h3(xi,yi+1,zi+1),h3(xi+1,yi+1,zi+1),fx),fy),fz)}
function f3(x,y,z,o=3){let s=0,a=.5,n=0;for(let i=0;i<o;i++){s+=a*n3(x,y,z);n+=a;a*=.5;x*=2.03;y*=2.03;z*=2.03}return s/n}

/* ---------- textures ---------- */
/* a texture is handed out at once and its pixels are worked out afterwards, a few rows per slice (fillTexG), before the
   model that uses it is first drawn: working a whole one out in one go held up a frame for tens of milliseconds */
let TEXQ=[];
function tex(fn,rep=1,color=false,size=256){const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d'),im=x.createImageData(size,size);
const t=new THREE.CanvasTexture(c);TEXQ.push({fn,size,im,x,j:0,t});t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;if(color)t.colorSpace=THREE.SRGBColorSpace;return t}
function texRow(q){const {fn,size,im}=q,j=q.j++;for(let i=0;i<size;i++){const v=fn(i/size,j/size),k=(j*size+i)*4,r=Array.isArray(v)?v:[v,v,v];im.data[k]=r[0]*255;im.data[k+1]=r[1]*255;im.data[k+2]=r[2]*255;im.data[k+3]=255}}
function* fillTexG(){while(TEXQ.length){const q=TEXQ[0];while(q.j<q.size){texRow(q);if(late())yield}if(TEXQ[0]===q){TEXQ.shift();q.x.putImageData(q.im,0,0);q.t.needsUpdate=true}}}
export function fillTex(){drain(fillTexG())}
function radial(stops,size=256){const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d'),g=x.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
for(const [o,a] of stops)g.addColorStop(o,'rgba(0,0,0,'+a+')');x.fillStyle=g;x.fillRect(0,0,size,size);return new THREE.CanvasTexture(c)}
let T;
function makeTextures(){const cl=x=>Math.max(0,Math.min(1,x));
T=lazy({
/* fried batter: golden base, darker browned ridges, tiny pores */
crustC:()=>tex((u,v)=>{const n=fbm(u,v,5,5),b=Math.pow(fbm(u,v,14,14,3),2.2),p=Math.pow(vn(u,v,46,46),6);return[cl(.86+.22*n-.28*b-.2*p),cl(.76+.22*n-.4*b-.25*p),cl(.6+.2*n-.5*b-.3*p)]},1,true),
/* glazed batter: warm gold, deeper orange where the glaze pools, a few toasty spots */
batC:()=>tex((u,v)=>{const n=fbm(u,v,6,6,4),g=Math.pow(fbm(u,v,3,3,3),1.5),t=Math.pow(fbm(u,v,24,24,2),4)*.6;return[cl(.98+.1*n-.05*g-.15*t),cl(.78+.14*n-.2*g-.22*t),cl(.48+.12*n-.25*g-.2*t)]},1,true),
crustB:()=>tex((u,v)=>cl(.25+fbm(u,v,12,12,5)*.55+fbm(u,v,40,40,2)*.3-Math.pow(fbm(u,v,70,70,2),4)*.5)),
/* pulled meat fibres run along u */
fiberC:()=>tex((u,v)=>{const s=fbm(u,v,2,36,4);return[cl(.78+.35*s),cl(.7+.35*s),cl(.62+.32*s)]},1,true),
fiberB:()=>tex((u,v)=>fbm(u,v,3,48,4)),
/* cooked chicken in sauce: faint fibres along the strip, soft golden browning in patches */
/* seared breast slices: grill-browned edges and patches over pale meat */
searC:()=>tex((u,v)=>{const f=fbm(u,v,2,40,3),e=Math.pow(Math.abs(v-.5)*2,3),b=Math.max(0,fbm(u,v,5,4,4)-.42)*1.8+e*.6;return[cl(1+.06*f-.32*b),cl(.94+.06*f-.45*b),cl(.82+.06*f-.62*b)]},1,true),
meatC:()=>tex((u,v)=>{const f=fbm(u,v,2,40,3),b=Math.max(0,fbm(u,v,4,6,4)-.48)*2.2;return[cl(.96+.08*f-.22*b),cl(.9+.08*f-.32*b),cl(.82+.08*f-.42*b)]},1,true),
/* glazed stoneware: faint iron specks */
cer:()=>tex((u,v)=>{const s=Math.pow(vn(u,v,120,40),18);return[cl(1-.35*s),cl(1-.38*s),cl(1-.42*s)]},1,true,512),
cerB:()=>tex((u,v)=>fbm(u,v,40,12,3)),
sauceB:()=>tex((u,v)=>fbm(u,v,4,4,4),2),
skinB:()=>tex((u,v)=>fbm(u,v,18,18,4)),
nutC:()=>tex((u,v)=>{const n=fbm(u,v,3,10,4),s=Math.pow(vn(u,v,30,10),5);return[cl(.86+.2*n-.25*s),cl(.66+.2*n-.25*s),cl(.44+.16*n-.2*s)]},1,true),
riceB:()=>tex((u,v)=>fbm(u,v,6,24,3)),
shadow:()=>radial([[0,.5],[.45,.24],[.75,.06],[1,0]]),
contact:()=>radial([[0,.55],[.55,.4],[.8,.12],[1,0]])})}
/* textures and shapes are made the first time a dish asks for them, so the first plate does not wait for the others */
function lazy(defs,box){const o={};for(const k in defs)Object.defineProperty(o,k,{configurable:true,enumerable:true,get(){const v=defs[k]();if(box)for(const g of [].concat(v))g.computeBoundingBox();Object.defineProperty(o,k,{value:v,enumerable:true});return v}});return o}

/* ---------- geometry helpers ---------- */
function uvSphere(g){const p=g.attributes.position,uv=new Float32Array(p.count*2);g.computeBoundingBox();const c=g.boundingBox.getCenter(new THREE.Vector3());
for(let i=0;i<p.count;i++){const x=p.getX(i)-c.x,y=p.getY(i)-c.y,z=p.getZ(i)-c.z,l=Math.hypot(x,y,z)||1;uv[i*2]=Math.atan2(z,x)/6.283+.5;uv[i*2+1]=Math.acos(Math.max(-1,Math.min(1,y/l)))/3.1416}
g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g}
/* push vertices along their normal by layered 3D noise; amps = [[amplitude,frequency],...] */
function displace(geo,amps,seed=0,mask){geo.deleteAttribute('normal');geo.deleteAttribute('uv');geo=mergeVertices(geo);geo.computeVertexNormals();
const p=geo.attributes.position,n=geo.attributes.normal;
for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);let d=0;for(const [a,f] of amps)d+=a*(f3(x*f+seed*7.1,y*f+seed*3.3,z*f-seed*5.7)-.5)*2;
if(mask)d*=mask(x,y,z);p.setXYZ(i,x+n.getX(i)*d,y+n.getY(i)*d,z+n.getZ(i)*d)}geo.computeVertexNormals();return uvSphere(geo)}
function bend(g,k,kz=0){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,p.getY(i)-k*x*x-kz*z*z)}g.computeVertexNormals();return g}
const capT=(t,e=.06)=>Math.sqrt(Math.min(1,Math.min(t,1-t)/e));
/* tube with a radius profile; flat < 1 squashes the cross section */
function tube(pts,segs,rad,radial=8,flat=1){const c=new THREE.CatmullRomCurve3(pts),C=[];for(let i=0;i<=segs;i++)C.push(c.getPoint(i/segs));
/* frames by parallel transport (cheap, and no sudden flips along long noodles) */
const T=new THREE.Vector3(),N=new THREE.Vector3(),B=new THREE.Vector3(),pos=new Float32Array((segs+1)*(radial+1)*3),nor=new Float32Array(pos.length),uv=new Float32Array((segs+1)*(radial+1)*2),idx=[];let q=0,w=0;
for(let i=0;i<=segs;i++){T.subVectors(C[Math.min(segs,i+1)],C[Math.max(0,i-1)]).normalize();
if(i===0){N.set(0,1,0);if(Math.abs(T.y)>.9)N.set(1,0,0)}N.addScaledVector(T,-N.dot(T)).normalize();B.crossVectors(T,N);
const t=i/segs,r=rad(t),P=C[i];for(let j=0;j<=radial;j++){const a=j/radial*6.2832,cs=Math.cos(a)*r,sn=Math.sin(a)*r*flat;
const nc=Math.cos(a)*flat,ns=Math.sin(a),nl=Math.hypot(nc,ns);nor[q]=(nc*N.x+ns*B.x)/nl;nor[q+1]=(nc*N.y+ns*B.y)/nl;nor[q+2]=(nc*N.z+ns*B.z)/nl;
pos[q++]=P.x+cs*N.x+sn*B.x;pos[q++]=P.y+cs*N.y+sn*B.y;pos[q++]=P.z+cs*N.z+sn*B.z;uv[w++]=t;uv[w++]=j/radial}}
for(let i=0;i<segs;i++)for(let j=0;j<radial;j++){const a=i*(radial+1)+j,b=a+radial+1;idx.push(a,a+1,b,b,a+1,b+1)}
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setIndex(idx);return g}
function strand(seed,len,r,o={}){const R=rng(seed),pts=[];for(let i=0;i<6;i++)pts.push(new THREE.Vector3(-len/2+len*i/5,(R()-.5)*(o.wy??.03),(R()-.5)*(o.wz??.05)));
return tube(pts,o.segs||28,t=>r*(o.taper?1-o.taper*t:1)*(.85+.3*n3(t*6+seed,seed,0))*capT(t),o.radial||8,o.flat??1)}
/* cut vegetable slab: rounded irregular square, curved like the vegetable wall it came from */
function slab(w,th,d,k,seed){const g=new THREE.BoxGeometry(w,th,d,12,1,10);const p=g.attributes.position;
for(let i=0;i<p.count;i++){let x=p.getX(i),z=p.getZ(i);const nx=x/(w/2),nz=z/(d/2),sq=1-.16*Math.pow(Math.abs(nx*nz),2),j=1+.09*(n3(x*9+seed,z*9,seed)-.5);x*=sq*j;z*=sq*j;p.setX(i,x);p.setZ(i,z)}
return uvSphere(bend(g,k,k*.25))}

/* push vertices along their normals by 3D noise, keeping the uv; ridge turns the noise into crisp crags (fried batter) */
/* radial: push along the direction from the centre instead of the normal, so duplicated seam vertices move together and no crack opens */
function dispN(geo,amps,seed,ridge=0,radial=0){geo.computeVertexNormals();const p=geo.attributes.position,n=geo.attributes.normal;
for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(radial){const l=Math.hypot(x,y,z)||1;n.setXYZ(i,x/l,y/l,z/l)}let d=0;for(const [a,f] of amps){const v=(f3(x*f+seed*7.1,y*f+seed*3.3,z*f-seed*5.7)-.5)*2;d+=a*(ridge?Math.abs(v)*2-.5:v)}
p.setXYZ(i,x+n.getX(i)*d,y+n.getY(i)*d,z+n.getZ(i)*d)}geo.computeVertexNormals();return geo}
/* a closed box mesh with shared vertices, to be bent into a piece */
function solid(w,h,d,sx,sy,sz){const g=new THREE.BoxGeometry(w,h,d,sx,sy,sz);g.deleteAttribute('normal');g.deleteAttribute('uv');return mergeVertices(g)}
/* a strip of chicken or beef, or a battered tender: long along x, wide along z, thin in y. Pillowy cross section,
   ends that narrow and thin out, a little bend and twist, ragged outline. u runs along the length (meat fibres) */
function ribbon(len,w,th,seed,o={}){const g=solid(len,th,w,o.sx||24,4,o.sz||8),p=g.attributes.position,uv=new Float32Array(p.count*2);
const tp=o.taper??.4,k=o.bend??0,tw=o.twist??0,cup=o.cup??0;
for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const nx=x/(len/2),nz=z/(w/2),end=Math.pow(Math.abs(nx),o.ep||3);
x*=1-.1*nz*nz*end;z*=(1-tp*end)*(1+(o.rag??.3)*(n3(x*9+seed,seed,1.7)-.5)*2+.12*(n3(x*31+seed,z*20,4.1)-.5)*2);y*=(.45+.55*Math.sqrt(Math.max(0,1-nz*nz)))*(1-.5*end)*(1+.3*(n3(x*6,seed*2,2.3)-.5));
const a=tw*nx,c=Math.cos(a),sn=Math.sin(a),y2=y*c-z*sn,z2=y*sn+z*c;y=y2-k*x*x+cup*z2*z2*8;z=z2;
uv[i*2]=x/len*(o.ru||1)+.5;uv[i*2+1]=nz*.5+.5;p.setXYZ(i,x,y,z)}
g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.computeVertexNormals();if(o.amps)dispN(g,o.amps,seed,o.ridge);return g}
/* a cut piece of a hollow vegetable (pepper, onion): a slab wrapped round a cylinder of radius rc along its length,
   skin side out. Vertex colours: skin outside, flesh inside, edge between */
function shell(len,w,th,rc,seed,o={}){const g=solid(len,th,w,o.sx||16,2,o.sz||8),p=g.attributes.position,col=new Float32Array(p.count*3);
const out=new THREE.Color(o.out||'#fff'),inn=new THREE.Color(o.inn||o.out||'#fff'),edge=new THREE.Color(o.edge||o.inn||o.out||'#fff'),c=new THREE.Color();
for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const nx=x/(len/2),nz=z/(w/2),side=y/(th/2);
const rx=1-(o.round??.18)*Math.pow(Math.abs(nz),4),rz=(1-(o.taper??0)*(nx*.5+.5))*(1-(o.round??.18)*Math.pow(Math.abs(nx),4));
x*=rx*(1+.08*(n3(z*20+seed,seed,0)-.5));z*=rz*(1+.12*(n3(x*14+seed,seed,3)-.5));
const a=z/rc,yy=(rc+y)*Math.cos(a)-rc,zz=(rc+y)*Math.sin(a);y=yy-(o.bend??0)*x*x;z=zz;p.setXYZ(i,x,y,z);
const rim=Math.max(Math.abs(nx),Math.abs(nz));c.copy(side>.5?out:side<-.5?inn:edge);if(o.edge&&rim>.96&&Math.abs(side)<.99)c.copy(edge);col.set([c.r,c.g,c.b],i*3)}
g.setAttribute('color',new THREE.BufferAttribute(col,3));g.computeVertexNormals();return uvSphere(g)}
/* crinkle-cut carrot slice: a disc with a scalloped edge, deeper orange towards the rim */
function flower(r,h,lobes){const g=new THREE.CylinderGeometry(r,r,h,lobes*10,1),p=g.attributes.position,col=new Float32Array(p.count*3),a0=new THREE.Color('#f8a04a'),a1=new THREE.Color('#e8620f'),c=new THREE.Color();
for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),rr=Math.hypot(x,z),a=Math.atan2(z,x),f=1+.16*Math.pow(Math.cos(a*lobes/2),2)-.08;p.setX(i,x*f);p.setZ(i,z*f);c.copy(a0).lerp(a1,Math.min(1,rr/r));col.set([c.r,c.g,c.b],i*3)}
g.setAttribute('color',new THREE.BufferAttribute(col,3));g.computeVertexNormals();return g}
/* wood ear: a thin, cupped, frilled disc */
function earGeo(s){const g=new THREE.RingGeometry(.004,.17,64,8).rotateX(-Math.PI/2),p=g.attributes.position;
for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),rr=Math.hypot(x,z)/.17,ca=Math.cos(a),sa=Math.sin(a),k=1+.36*(n3(ca*1.1+s,sa*1.1,s)-.5)*2,
w=n3(ca*1.6+s*2,sa*1.6,s+5)*4;p.setXYZ(i,x*k,.04*Math.sin(a*3+w)*rr*rr*rr+.05*rr*rr-.04*Math.sin(a*2+s)*rr,z*k)}g.computeVertexNormals();return g}

let G;
function makeGeos(){const ico=(r,d)=>new THREE.IcosahedronGeometry(r,d);G=lazy({
chunk:()=>[1,2,3].map((s,i)=>displace(ico(.1,6).scale(...[[1.05,.78,.9],[1.2,.72,.85],[.92,.84,1.05]][i]),[[.04,4.5],[.02,11],[.008,30]],s)),
nug:()=>[4,5,6].map(s=>{const g=new THREE.BoxGeometry(.095,.072,.085,8,8,8);const p=g.attributes.position,v=new THREE.Vector3();
for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const l=v.length();v.lerp(v.clone().normalize().multiplyScalar(l*.8),.45);p.setXYZ(i,v.x,v.y,v.z)}return displace(g,[[.006,16],[.003,40]],s)}),
shred:()=>[11,12,13,14,15].map(s=>strand(s,.13+.05*(s%3),.021,{flat:.45,wy:.012,wz:.018,radial:9})),
strip:()=>[1,2,3].map((s,i)=>bend(displace(new THREE.CapsuleGeometry(.036,.22,6,14).rotateZ(Math.PI/2).scale(1,.72,1.25),[[.014,12],[.008,30]],s+9),[1.1,-.8,.5][i])),
pepSq:()=>[[.15,.12,2.2],[.13,.11,2.6],[.17,.12,1.8]].map(([w,d,k],i)=>slab(w,.016,d,k,i)),
pepStrip:()=>[[.26,1.4],[.22,-1]].map(([w,k],i)=>slab(w,.014,.03,k,i+5)),
petal:()=>[[.2,.05,4],[.16,.045,5]].map(([w,d,k],i)=>slab(w,.011,d,k,i+8)),
ear:()=>[5,6].map(s=>{const g=new THREE.CircleGeometry(.1,40,0,6.2832).rotateX(-Math.PI/2);const p=g.attributes.position;
for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),k=1+.25*(n3(Math.cos(a)*2+s,Math.sin(a)*2,s)-.5)*2;const rr=Math.hypot(x,z)/.1;p.setXYZ(i,x*k,.012*Math.sin(a*3+s)*rr+.02*rr*rr,z*k)}g.computeVertexNormals();return g}),
bit:()=>[displace(ico(.028,2),[[.008,30]],6)],
jul:()=>[bend(new THREE.BoxGeometry(.18,.018,.018,10,1,1),.6)],
pine:()=>[displace(new THREE.CylinderGeometry(.12,.12,.075,3,3,false,0,Math.PI/2.6),[[.006,18]],7)],
slice:()=>[displace(new THREE.CylinderGeometry(.056,.06,.02,28,1),[[.003,30]],3)],
nut:()=>[1,2].map(s=>displace(new THREE.SphereGeometry(.043,20,14).scale(1,.78,1.32),[[.003,30]],s)),
chili:()=>[21,22,23].map(s=>strand(s,.15+.02*(s%2),.024,{flat:.7,taper:.55,wz:.06})),
ring:()=>[new THREE.CylinderGeometry(.022,.022,.026,18,1,true)],
greens:()=>[31,32].map(s=>strand(s,.12,.011,{flat:.4,radial:6})),
bean:()=>[41,42].map(s=>strand(s,.26,.019,{wz:.04,segs:24})),
leaf:()=>[8,9].map(s=>{const g=new THREE.PlaneGeometry(.24,.17,12,9).rotateX(-Math.PI/2);const p=g.attributes.position;
for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,.035*Math.sin(x*28+s)*Math.cos(z*22)+.12*z*z*8-.6*x*x)}g.computeVertexNormals();return g}),
seed:()=>[new THREE.SphereGeometry(.011,8,5).scale(1,.55,1.7)],
grain:()=>new THREE.CapsuleGeometry(.014,.054,2,6).rotateZ(Math.PI/2).scale(1,.82,1),
/* from the owner's photos: velveted chicken strips (Yuxiang), sliced seared breast (Lo Mein), battered tenders and beef strips */
cstrip:()=>[1,2,3,4].map(s=>ribbon(.42+.08*(s%2),.1+.018*(s%3),.04,s,{sx:28,taper:.2,ep:6,rag:.35,bend:.5*(s%2?1:-1),twist:.18*(s-2.5),amps:[[.005,24]]})),
breast:()=>[5,6,7].map(s=>ribbon(.46+.05*(s%2),.15,.045,s,{sx:28,sz:10,taper:.55,ep:2.5,bend:.2,twist:.05,cup:.12,rag:.15,amps:[[.004,24]]})),
tender:()=>[8,9,10].map(s=>ribbon(.5+.06*(s%2),.14+.015*(s%3),.1,s,{sx:30,sz:12,taper:.3,ep:4,bend:.5*(s%2?1:-1),twist:.2,rag:.25,amps:[[.022,9],[.012,20]]})),
beef:()=>[11,12,13].map(s=>ribbon(.3+.05*(s%2),.13,.08,s,{sx:22,sz:10,taper:.25,ep:3,bend:.4*(s%2?1:-1),twist:.15,rag:.35,amps:[[.02,10],[.01,24]]})),
/* sweet and sour: knobbly battered chunks */
batter:()=>[1,2,3].map((s,i)=>dispN(uvSphere(new THREE.IcosahedronGeometry(.15,10).scale(...[[1.15,.8,.95],[1.25,.75,.9],[1,.85,1.1]][i])),[[.075,2.6],[.035,6],[.016,13]],s+20,0,1)),
/* peppers: long strips and squares off the curved wall; onion petals off the curved layers; scalloped carrot */
pepStripR:()=>[1,2].map(s=>shell(.5,.085,.017,.12,s,{out:'#c3170e',inn:'#e6553f',edge:'#e64a38',bend:s===1?.8:-.6,sx:22,sz:4})),
pepStripG:()=>[3,4].map(s=>shell(.48,.085,.017,.12,s,{out:'#2f7a1f',inn:'#7dae4c',edge:'#8bbb58',bend:s===3?.7:-.8,sx:22,sz:4})),
pepStripY:()=>[5,6].map(s=>shell(.48,.085,.017,.12,s,{out:'#e8b416',inn:'#f4d45c',edge:'#f6da6a',bend:s===5?.7:-.5,sx:22,sz:4})),
pepSqR:()=>[1,2,3].map(s=>shell(.2+.03*(s%2),.17,.02,.32,s,{out:'#c8180e',inn:'#e85a44',edge:'#ea5240',round:.12})),
pepSqG:()=>[4,5].map(s=>shell(.19+.03*(s%2),.16,.02,.32,s,{out:'#2e7d20',inn:'#86b552',edge:'#90be5c',round:.12})),
onionR:()=>[1,2,3].map(s=>shell(.3+.04*(s%2),.15,.026,.22,s,{out:'#7e2457',inn:'#efdde6',edge:'#c995b4',taper:.45,round:.25,sx:16,sz:10})),
onionW:()=>[4,5].map(s=>shell(.3+.04*(s%2),.14,.018,.22,s,{out:'#efe6c8',inn:'#f6f1e0',edge:'#e9dfb8',taper:.4,round:.25,sx:16,sz:10})),
sliverR:()=>[6,7].map(s=>shell(.38,.03,.014,.07,s,{out:'#86305e',inn:'#e8cfdc',edge:'#d7a9c2',bend:s===6?1.4:-1.2,sx:20,sz:3})),
sliverW:()=>[8,9].map(s=>shell(.28,.024,.012,.06,s,{out:'#efe5c4',inn:'#f7f2e2',bend:s===8?1.3:-1.1,sx:20,sz:3})),
carrotF:()=>[flower(.105,.032,8),flower(.095,.03,8)],
pineC:()=>[1,2,3].map(s=>{const g=solid(.19,.1,.16,8,4,8),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setZ(i,z*(1-.5*(x/.19+.5)));}return dispN(uvSphere(g),[[.006,18],[.003,40]],s+30)}),
ear2:()=>[5,6,7].map(earGeo),
cab:()=>[1,2,3].map(s=>strand(s+60,.3+.05*(s%2),.024,{flat:.2,wy:.05,wz:.1,radial:6,segs:22})),
juls:()=>[bend(new THREE.BoxGeometry(.3,.02,.02,12,1,1),.6),bend(new THREE.BoxGeometry(.25,.018,.018,10,1,1),-.5)],
mince:()=>[1,2].map(s=>displace(new THREE.IcosahedronGeometry(.022,1).scale(1.3,.7,1),[[.005,40]],s+40)),
scal:()=>[new THREE.CylinderGeometry(.026,.026,.06,14,1,true).rotateZ(Math.PI/2)]},true)}

/* ---------- materials ---------- */
const mats={};
function mat(key,o){return mats[key]||(mats[key]=new THREE.MeshPhysicalMaterial({envMapIntensity:.85,...o}))}
const glazed=(c,o={})=>mat('gz'+c,{color:c,map:T.crustC,bumpMap:T.crustB,bumpScale:5,roughness:.62,clearcoat:1,clearcoatRoughness:.2,...o});
const seared=c=>mat('se'+c,{color:c,map:T.fiberC,bumpMap:T.fiberB,bumpScale:3,roughness:.5,clearcoat:.85,clearcoatRoughness:.22});
const veg=(c,o={})=>mat('vg'+c+(o.side||''),{color:c,bumpMap:T.skinB,bumpScale:.5,roughness:.3,clearcoat:1,clearcoatRoughness:.1,...o});
/* cut vegetables whose colours come from the geometry (skin, flesh, edge) */
const vcol=(k,o={})=>mat('vc'+k,{color:'#fff',vertexColors:true,bumpMap:T.skinB,bumpScale:.4,roughness:.32,clearcoat:.9,clearcoatRoughness:.12,side:THREE.DoubleSide,...o});
const soft=(c,r=.5,o={})=>mat('so'+c+r,{color:c,bumpMap:T.skinB,bumpScale:.8,roughness:r,sheen:.4,sheenColor:new THREE.Color('#fff'),...o});

/* ---------- piling ---------- */
/* A height map of everything already on the plate. Plate, sauce, rice and every placed piece write their real
   top surface into it. A new piece is lowered until one of its own points touches that surface, then sinks a
   little into the sauce, so nothing hovers over gaps between thin shreds or over dips in the sauce. */
let R=Math.random,JOBS=[];
const bedH=(d,p)=>p.h*(p.bedK??.55)*Math.pow(Math.max(0,1-(d/p.rad)**2),.7);
const HG=.02,HW=200,HO=-2;const HF=new Float32Array(HW*HW);let HF0;
const hk=(x,z)=>{const i=Math.round((x-HO)/HG),j=Math.round((z-HO)/HG);return i<0||j<0||i>=HW||j>=HW?-1:j*HW+i};
const hAt=(x,z)=>{const k=hk(x,z);return k<0?0:HF[k]};
function hPut(x,z,y,r=0){const i0=Math.round((x-HO)/HG),j0=Math.round((z-HO)/HG);for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){const i=i0+di,j=j0+dj;if(i<0||j<0||i>=HW||j>=HW)continue;const k=j*HW+i;if(HF[k]<y)HF[k]=y}}
const _v=new THREE.Vector3(),_m=new THREE.Matrix4();
function hMesh(geo,x,y,z,r=1,lift=0){const p=geo.attributes.position;for(let i=0;i<p.count;i++)hPut(p.getX(i)+x,p.getZ(i)+z,p.getY(i)+y+lift,r)}
function hPlate(prof){for(let j=0;j<HW;j++)for(let i=0;i<HW;i++){const r=Math.hypot(HO+i*HG,HO+j*HG);let y=prof[prof.length-1][1];
for(let k=1;k<prof.length;k++)if(r<=prof[k][0]){const [x0,y0]=prof[k-1],[x1,y1]=prof[k];y=y0+(y1-y0)*(r-x0)/(x1-x0);break}HF[j*HW+i]=y}}
/* up to 260 surface points per shape, used for contact tests */
function samp(geo){if(geo.userData.s)return geo.userData.s;const p=geo.attributes.position,st=Math.max(1,Math.floor(p.count/260)),a=[];
for(let i=0;i<p.count;i+=st)a.push(p.getX(i),p.getY(i),p.getZ(i));return geo.userData.s=new Float32Array(a)}
/* angle of repose: a piece landing on a slope steeper than ~35 degrees rolls downhill before it settles */
const DIRS=[...Array(8)].map((_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
function slide(x,z,p){const st=.04,lim=st*.7;for(let it=0;it<12;it++){const h=hAt(x,z);let bx=0,bz=0,bd=lim;
for(const [dx,dz] of DIRS){const nx=x+dx*st,nz=z+dz*st;if(Math.hypot(nx-p.x,nz-p.z)>p.rad*1.02)continue;const d=h-hAt(nx,nz);if(d>bd){bd=d;bx=nx;bz=nz}}
if(!bx&&!bz)break;x=bx;z=bz}return[x,z]}
function pieces(geos,material,count,p,o={}){const grp=new THREE.Group();const per=Math.ceil(count/geos.length);
for(const geo of geos){const m=new THREE.InstancedMesh(geo,material,per);m.castShadow=m.receiveShadow=true;grp.add(m);
for(let i=0;i<per;i++)JOBS.push({m,i,geo,p,o,late:o.top?1:0,key:R()})}return grp}
const dummy=new THREE.Object3D(),tmpC=new THREE.Color(),_q=new THREE.Quaternion(),_n=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
/* settling: every piece tries several landing spots and several orientations (each tilted to the local slope),
   is lowered until it touches what is below, and keeps the pose whose centre of mass ends lowest. That is what
   gravity does: pieces lie on their broad side, nestle into gaps and spread into a layer instead of balancing on a tip */
const _M=new THREE.Matrix4();
/* plate building can run in small slices (buildAsync) so the page keeps drawing: it pauses between pieces once its
   slice of time is used up. DEAD is the end of the current slice; a normal build() never pauses. */
let DEAD=Infinity;const late=()=>performance.now()>DEAD;
function placeAll(){return drain(placeAllG())}
function* placeAllG(){const SH=[];JOBS.sort((a,b)=>a.late-b.late||a.key-b.key);const placed=[];HF0=HF.slice();let TA=new Float32Array(1600),TB=new Float32Array(1600);
for(const j of JOBS){if(late())yield;const {p,o,geo}=j;const [s0,s1]=o.s||[.85,1.15],sc=s0+(s1-s0)*R(),fl=o.flat??.35;
const S=samp(geo),n=S.length/3;let best=1e9,x,z,rest,lo,hi,rad,cm=null;
for(let c=0,ok=0;c<28&&ok<(o.top?3:8);c++){const rr=p.rad*(o.spread??.92)*Math.pow(R(),o.center??.5),a=R()*6.283;let cx=p.x+rr*Math.cos(a),cz=p.z+rr*Math.sin(a);[cx,cz]=slide(cx,cz,p);
const av=p.avoid;if(av&&Math.hypot(cx-av.x,cz-av.z)<av.rad+.1)continue;ok++;
for(let q=0;q<(o.top?3:4);q++){
if(fl>=2||q>1)dummy.rotation.set(R()*6.283,R()*6.283,R()*6.283);else dummy.rotation.set((q%2?Math.PI:0)+(R()-.5)*Math.PI*fl*.5,R()*6.283,(R()-.5)*Math.PI*fl*.5);
dummy.position.set(0,0,0);dummy.scale.setScalar(sc);dummy.updateMatrix();let r0=0;
for(let k=0;k<n;k++){_v.set(S[k*3],S[k*3+1],S[k*3+2]).applyMatrix4(dummy.matrix);r0=Math.max(r0,Math.hypot(_v.x,_v.z))}
/* lie along the surface under the piece: slope measured across its own footprint, limited to about 30 degrees */
if(fl<2){const e=Math.max(.04,r0*.7);let gx=(hAt(cx+e,cz)-hAt(cx-e,cz))/(2*e),gz=(hAt(cx,cz+e)-hAt(cx,cz-e))/(2*e);const gm=Math.hypot(gx,gz),lim=.58;if(gm>lim){gx*=lim/gm;gz*=lim/gm}
_n.set(-gx,1,-gz).normalize();_q.setFromUnitVectors(UP,_n);dummy.quaternion.premultiply(_q);dummy.updateMatrix()}
let l0=1e9,h0=-1e9,my=0;for(let k=0;k<n;k++){_v.set(S[k*3],S[k*3+1],S[k*3+2]).applyMatrix4(dummy.matrix);TB[k*3]=_v.x;TB[k*3+1]=_v.y;TB[k*3+2]=_v.z;my+=_v.y;if(_v.y<l0)l0=_v.y;if(_v.y>h0)h0=_v.y}my/=n;
let touch=-1e9;for(let k=0;k<n;k++){const h=hAt(cx+TB[k*3],cz+TB[k*3+2])-(TB[k*3+1]-l0);if(h>touch)touch=h}
const dd=Math.hypot(cx-p.x,cz-p.z),dome=p.y+p.h*Math.sqrt(Math.max(0,1-(dd/p.rad)**2)),com=touch+(my-l0),cost=com+Math.max(0,com-dome)*12;
if(cost<best){best=cost;x=cx;z=cz;rest=touch;lo=l0;hi=h0;rad=r0;cm=(cm||new THREE.Matrix4()).copy(dummy.matrix);const t=TA;TA=TB;TB=t}}}
if(!cm)continue;
const sink=Math.min((o.sink??.3)*(hi-lo),.035),py=rest-lo-sink;_M.makeTranslation(x,py,z).multiply(cm);j.m.setMatrixAt(j.i,_M);
let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let k=0;k<n;k++){const ax=TA[k*3],az=TA[k*3+2];if(ax<x0)x0=ax;if(ax>x1)x1=ax;if(az<z0)z0=az;if(az>z1)z1=az}
const kb=hk(x,z);if(!o.noShadow&&!p.ns&&rest-(kb<0?0:HF0[kb])<.03)SH.push([x+(x0+x1)/2,hAt(x,z),z+(z0+z1)/2,(x1-x0)*1.05+.02,(z1-z0)*1.05+.02,hAt(x+.04,z)-hAt(x-.04,z),hAt(x,z+.04)-hAt(x,z-.04)]);
for(let k=0;k<n;k++)hPut(x+TA[k*3],z+TA[k*3+2],py+TA[k*3+1]);
placed.push({x,z,y:py+(lo+hi)/2,r:rad*.8,t:(hi-lo)/2,j})}
/* baked contact shading: pieces with others resting on them get darker */
for(const a of placed){let occ=0;for(const b of placed){if(b===a||b.y<=a.y+a.t*.4)continue;const d=Math.hypot(a.x-b.x,a.z-b.z),Q=(a.r+b.r)*.95;if(d<Q)occ+=1-d/Q}
const o=a.j.o,ao=.5+.5/(1+.8*occ),l=(1-R()*(o.vary??.18))*ao,w=R()*(o.brown??.4);tmpC.setRGB(l,l*(1-.07*w),l*(1-.15*w));a.j.m.setColorAt(a.j.i,tmpC)}
for(const m of new Set(JOBS.map(j=>j.m))){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingBox();m.computeBoundingSphere()}
/* contact shadows: a soft dark patch on whatever each piece rests on, where the soft shadow map is too blurry to show contact */
const sm=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:T.contact,transparent:true,opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}),SH.length);sm.renderOrder=1;sm.userData.pieceShadow=.5;
SH.forEach(([sx,sy,sz,w,d,gx,gz],i)=>{_n.set(-gx/.08,1,-gz/.08).normalize();dummy.quaternion.setFromUnitVectors(UP,_n);dummy.position.set(sx,sy+.004,sz);dummy.scale.set(w,1,d);dummy.updateMatrix();sm.setMatrixAt(i,dummy.matrix)});
return sm}

function contact(p,k=1.3,op=.55){const m=new THREE.Mesh(new THREE.PlaneGeometry(p.rad*2*k,p.rad*2*k).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:T.contact,transparent:true,opacity:op,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
m.position.set(p.x,p.y+.002,p.z);m.renderOrder=1;return m}
/* sauce: a glossy pool with a rounded meniscus plus a sauced bed that gives the pile its body */
function sauce(color,p,bedColor){return drain(sauceG(color,p,bedColor))}
function* sauceG(color,p,bedColor){const grp=new THREE.Group();const g=new THREE.RingGeometry(0,1,160,18),pos=g.attributes.position,k0=R()*6;
for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),r=Math.hypot(x,y),a=Math.atan2(y,x),k=(1+.05*Math.sin(a*4+k0)+.03*Math.sin(a*7+k0*2)+.02*Math.sin(a*13))*p.rad*(p.pool??1.12);
pos.setXYZ(i,x*k,.01+.008*sm(Math.min(1,(1-r)/.22)),-y*k)}g.computeVertexNormals();
const pool=new THREE.Mesh(g,mat('po'+color,{color,bumpMap:T.sauceB,bumpScale:.3,roughness:.4,clearcoat:.25,clearcoatRoughness:.2,envMapIntensity:.08,specularIntensity:.5}));pool.position.set(p.x,p.y,p.z);pool.receiveShadow=true;hMesh(g,p.x,p.y,p.z,2);pool.material.polygonOffset=true;pool.material.polygonOffsetFactor=-1;
if(late())yield;const bd=bedMesh(bedColor||color,p);grp.add(contact(p,1.35,.5),pool,bd);return grp}
function bedMesh(color,p,k=.97){const prof=[];for(let i=0;i<=24;i++){const d=p.rad*k*i/24;prof.unshift(new THREE.Vector2(d,bedH(d,p)+.004))}
const bed=new THREE.Mesh(displace(new THREE.LatheGeometry(prof,96),[[.028,7],[.01,20]],3,(x,y)=>Math.min(1,Math.max(0,(y-p.y-.006)/.06))),mat('bd'+color,{color,bumpMap:T.sauceB,bumpScale:.4,roughness:.3,clearcoat:.7,clearcoatRoughness:.14,envMapIntensity:.3}));
bed.position.set(p.x,p.y,p.z);bed.castShadow=bed.receiveShadow=true;hMesh(bed.geometry,p.x,p.y,p.z,2);return bed}
/* steamed rice: molded dome, grains lie along its surface */
function rice(p){return drain(riceG(p))}
function* riceG(p){const grp=new THREE.Group();const H=d=>p.h*Math.pow(Math.max(0,1-(d/p.rad)**2.3),.5);
const prof=[];for(let i=0;i<=30;i++){const d=p.rad*.985*i/30;prof.unshift(new THREE.Vector2(d,H(d)*.97))}
const dome=new THREE.Mesh(displace(new THREE.LatheGeometry(prof,80),[[.012,10]],2,(x,y)=>Math.min(1,y/.05)),mat('rdome',{color:'#f3eee4',roughness:.6,emissive:'#26231e'}));dome.position.set(p.x,p.y,p.z);dome.receiveShadow=dome.castShadow=true;hMesh(dome.geometry,p.x,p.y,p.z,2,.014);
const N=2800,m=new THREE.InstancedMesh(G.grain,mat('rice',{color:'#fffdf7',bumpMap:T.riceB,bumpScale:.4,roughness:.4,clearcoat:.35,clearcoatRoughness:.3,sheen:.7,sheenColor:new THREE.Color('#ffffff'),emissive:'#2c2a24',envMapIntensity:1}),N);
const yaw=new THREE.Quaternion(),tilt=new THREE.Euler();
for(let i=0;i<N;i++){if((i&63)===63&&late())yield;const d=p.rad*Math.sqrt(R())*.995,a=R()*6.283,e=.002,s=(H(d+e)-H(Math.max(0,d-e)))/(2*e);
_n.set(-s*Math.cos(a),1,-s*Math.sin(a)).normalize();_q.setFromUnitVectors(UP,_n);yaw.setFromAxisAngle(UP,R()*6.283);tilt.set((R()-.5)*.9,0,(R()-.5)*.9);
dummy.quaternion.copy(_q).multiply(yaw).multiply(new THREE.Quaternion().setFromEuler(tilt));
dummy.position.set(p.x+d*Math.cos(a),p.y+H(d)+.004+R()*.012,p.z+d*Math.sin(a)).addScaledVector(_n,.004);dummy.scale.setScalar(.85+.3*R());dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
const l=.9+.1*R();tmpC.setRGB(l,l*.995,l*.975);m.setColorAt(i,tmpC)}
m.receiveShadow=true;m.computeBoundingBox();m.computeBoundingSphere();grp.add(contact(p,1.3,.45),dome,m);return grp}
/* noodles: long strands that swirl round the nest in smooth curves (each keeps a slowly changing curvature, pulled
   towards the swirl), lie on whatever is already there and so pile into a mound, smoothed along their length so they
   drape instead of zigzagging. Colour drifts along each strand (soy browning) */
function noodles(color,n,p,thick,o){return drain(noodlesG(color,n,p,thick,o))}
function* noodlesG(color,n,p,thick=.017,o={}){const gs=[],base=new THREE.Color(color),dark=new THREE.Color(o.dark||'#7a4214');const merged=new THREE.Group();merged.add(bedMesh(base.clone().multiplyScalar(.78).getStyle(),p,.78));
const spin=R()<.5?1:-1,STEP=.03,NS=o.steps||64,H0=HF.slice(),h0=(x,z)=>{const k=hk(x,z);return k<0?0:H0[k]};
for(let i=0;i<n;i++){if(late())yield;let a=R()*6.283,r=p.rad*Math.sqrt(R())*.88,x=p.x+r*Math.cos(a),z=p.z+r*Math.sin(a);let hd=Math.atan2(z-p.z,x-p.x)+spin*Math.PI/2+(R()-.5)*1.4,kap=(R()-.5)*.5;const th=thick*(.9+.2*R()),P=[];
for(let k=0;k<NS;k++){P.push([x,z]);kap+=(R()-.5)*.18;kap*=.92;const tang=Math.atan2(z-p.z,x-p.x)+spin*Math.PI/2;let dh=tang-hd;dh=Math.atan2(Math.sin(dh),Math.cos(dh));hd+=kap+dh*.05;
let nx=x+Math.cos(hd)*STEP,nz=z+Math.sin(hd)*STEP;if(Math.hypot(nx-p.x,nz-p.z)>p.rad*.93){hd+=spin*.5;nx=x+Math.cos(hd)*STEP;nz=z+Math.sin(hd)*STEP}x=nx;z=nz}
/* rest on what is below, capped by the dome, then smooth the height along the strand */
let Y=P.map(([x,z])=>{let y=0;for(const [dx,dz] of [[0,0],[th,0],[-th,0],[0,th],[0,-th]])y=Math.max(y,hAt(x+dx,z+dz));const dd=Math.hypot(x-p.x,z-p.z),cap=p.y+p.h*1.5*Math.sqrt(Math.max(0,1-(dd/(p.rad*.97))**2));return Math.max(Math.min(y,cap),h0(x,z))+th*.95});
const F=Y.slice();for(let it=0;it<4;it++)Y=Y.map((y,k)=>Math.max(F[k]-th*.35,(Y[Math.max(0,k-1)]+2*y+Y[Math.min(Y.length-1,k+1)])/4));
const pts=P.map(([x,z],k)=>new THREE.Vector3(x,Y[k],z));
const g=tube(pts,Math.round(NS*1.5),t=>th*capT(t,.015),o.radial||6);hMesh(g,0,0,0,0);const c=base.clone().multiplyScalar(.85+.25*R()),cols=new Float32Array(g.attributes.position.count*3),pa=g.attributes.position.array,ph=R()*20,cc=new THREE.Color();
const RAD=(o.radial||6)+1;for(let k=0;k<cols.length;k+=3){const ring=Math.floor(k/3/RAD)*RAD*3;if(k===ring){const ao=.8+.2*Math.min(1,(pa[k+1]-p.y)/(p.h*.85)),sv=Math.max(0,n3(pa[k]*5+ph,pa[k+2]*5,ph)-.5)*1.4;cc.copy(c).lerp(dark,Math.min(.45,sv)).multiplyScalar(ao)}cols[k]=cc.r;cols[k+1]=cc.g;cols[k+2]=cc.b}
g.setAttribute('color',new THREE.BufferAttribute(cols,3));gs.push(g)}
for(let i=0;i<gs.length;i+=40){if(late())yield;const part=gs.slice(i,i+40);const geo=part.length>1?mergeGeos(part):part[0];
const m=new THREE.Mesh(geo,mat('nd'+thick,{vertexColors:true,bumpMap:T.riceB,bumpScale:.35,roughness:.32,clearcoat:.8,clearcoatRoughness:.18,envMapIntensity:.7}));m.castShadow=m.receiveShadow=true;merged.add(m)}return merged}
function mergeGeos(list){let n=0,ni=0;for(const g of list){n+=g.attributes.position.count;ni+=g.index.count}
const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3),uv=new Float32Array(n*2),idx=new Uint32Array(ni);let o=0,oi=0;
for(const g of list){pos.set(g.attributes.position.array,o*3);nor.set(g.attributes.normal.array,o*3);col.set(g.attributes.color.array,o*3);uv.set(g.attributes.uv.array,o*2);
const ix=g.index.array;for(let k=0;k<ix.length;k++)idx[oi+k]=ix[k]+o;o+=g.attributes.position.count;oi+=ix.length}
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setIndex(new THREE.BufferAttribute(idx,1));return g}

/* glazed stoneware plate or bowl, unglazed foot ring, optional painted rim band */
function plate(kind,rim){const bowl=kind==='bowl';
const pts=bowl?[[0,.05],[.7,.05],[.95,.16],[1.18,.42],[1.3,.62],[1.33,.645],[1.35,.62],[1.24,.42],[1,.14],[.74,.01],[.68,-.04],[.58,-.04],[.55,0],[0,.01]]
:[[0,.055],[1.0,.055],[1.24,.1],[1.5,.22],[1.6,.268],[1.627,.266],[1.645,.25],[1.64,.235],[1.56,.19],[1.27,.07],[1.03,0],[.97,-.033],[.86,-.033],[.82,0],[0,.01]];
const g=new THREE.LatheGeometry(pts.map(([x,y])=>new THREE.Vector2(x,y)),180);const p=g.attributes.position,col=new Float32Array(p.count*3);
for(let i=0;i<p.count;i++){const y=p.getY(i),foot=y<-.015;col[i*3]=foot?.84:1;col[i*3+1]=foot?.8:1;col[i*3+2]=foot?.72:1}g.setAttribute('color',new THREE.BufferAttribute(col,3));
const grp=new THREE.Group();const m=new THREE.Mesh(g,mat('cer',{color:'#f7f5f0',vertexColors:true,map:T.cer,bumpMap:T.cerB,bumpScale:.06,roughness:.2,clearcoat:1,clearcoatRoughness:.04,side:THREE.DoubleSide,envMapIntensity:1}));
m.castShadow=m.receiveShadow=true;grp.add(m);
if(rim){const top=bowl?[1.338,.646]:[1.62,.268];const gold=rim==='#c9a24a';const t=new THREE.Mesh(new THREE.TorusGeometry(top[0],.012,10,200).rotateX(Math.PI/2).scale(1,.4,1),mat('rim'+rim,{color:rim,metalness:gold?1:0,roughness:gold?.22:.3,clearcoat:1}));t.position.y=top[1];grp.add(t)}
const sz=bowl?2.9:3.8,sh=new THREE.Mesh(new THREE.PlaneGeometry(sz,sz).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:T.shadow,transparent:true,depthWrite:false}));sh.position.y=-.03;grp.add(sh);return grp}

/* ---------- recipes: ingredient layers [{name,color,obj,base}] ---------- */
const RICE={x:-.66,z:.2,rad:.5,h:.44,y:.055},MAIN={x:.34,z:-.08,rad:.74,h:.6,y:.055,bedK:.55,avoid:RICE};
function L(name,color,obj,base){const g=new THREE.Group();g.add(obj);return{name,color,obj:g,base:!!base}}
const ring=()=>veg('#86b94a',{side:THREE.DoubleSide});
/* each recipe follows the owner's photo of the dish (public/photos) */
const RECIPES={
yuxiang:function*(){const M={...MAIN,h:.4,bedK:.42};const o=[];o.push(L('Steamed rice','#f3efe6',(yield* riceG(RICE)),1));if(late())yield;o.push(L('Yuxiang sauce','#c0601e',(yield* sauceG('#c8561a',M,'#b2501c')),1));if(late())yield;o.push(L('Shredded chicken','#e2b77a',pieces(G.cstrip,mat('velvet',{color:'#e08a30',map:T.meatC,bumpMap:T.fiberB,bumpScale:.35,roughness:.45,clearcoat:.5,clearcoatRoughness:.25,envMapIntensity:.22}),66,M,{flat:.12,s:[.85,1.1],sink:.25,brown:.6,center:.7})));if(late())yield;o.push(L('Wood ear mushroom','#2b2220',pieces(G.ear2,veg('#3b2417',{side:THREE.DoubleSide,roughness:.32,envMapIntensity:.4,clearcoat:.8,clearcoatRoughness:.15}),10,M,{flat:.45,s:[.7,.95]})));if(late())yield;o.push(L('Bell pepper','#d62b1f',(()=>{const g=new THREE.Group();g.add(pieces(G.pepStripR,vcol('pep'),12,M,{flat:.18,sink:.2}),pieces(G.pepStripG,vcol('pep'),10,M,{flat:.18,sink:.2}));return g})()));if(late())yield;o.push(L('Ginger','#e9cf86',pieces(G.juls,soft('#e6cf93',.45),18,M,{flat:.2})));if(late())yield;o.push(L('Garlic','#e6c27a',pieces(G.mince,soft('#e3bd70',.4,{clearcoat:.6}),46,M,{top:1,s:[.8,1.2],spread:.75})));if(late())yield;return o},
sweetsour:function*(){const M={...MAIN,h:.24,bedK:.06};const o=[];o.push(L('Steamed rice','#f3efe6',(yield* riceG(RICE)),1));if(late())yield;o.push(L('Sweet and sour sauce','#d4502a',(yield* sauceG('#d2561a',M,'#b84a16')),1));if(late())yield;o.push(L('Crispy chicken','#d98b3a',pieces(G.batter,mat('batter',{color:'#dc8838',map:T.batC,bumpMap:T.crustB,bumpScale:3,roughness:.42,clearcoat:.9,clearcoatRoughness:.18,envMapIntensity:.5}),21,M,{flat:2,s:[.78,.92],center:.9,spread:1,vary:.12,brown:.5})));if(late())yield;o.push(L('Pineapple','#f3c623',pieces(G.pineC,veg('#eeaa22',{roughness:.28,clearcoat:.8,clearcoatRoughness:.15}),8,M,{s:[.7,.9],flat:2,spread:.8})));if(late())yield;o.push(L('Red onion','#8e2f62',pieces(G.onionR,vcol('onion'),9,M,{flat:.5,spread:.85,s:[.7,.85]})));if(late())yield;o.push(L('Carrot','#ee7a1f',pieces(G.carrotF,vcol('carrot',{side:THREE.FrontSide}),6,M,{flat:.6,spread:.8})));if(late())yield;o.push(L('Bell pepper','#d62b1f',pieces(G.pepSqR,vcol('pep'),6,M,{flat:.5,spread:.85})));if(late())yield;o.push(L('Sesame','#f2ead6',pieces(G.seed,soft('#efe2bf',.4),90,M,{top:1,flat:2,spread:.72})));if(late())yield;return o},
kungpao:function*(){const o=[];o.push(L('Steamed rice','#f3efe6',(yield* riceG(RICE)),1));if(late())yield;o.push(L('Sichuan sauce','#7a3416',(yield* sauceG('#5e230e',MAIN,'#5a240f')),1));if(late())yield;o.push(L('Diced chicken','#c48850',pieces(G.nug,seared('#9a5226'),90,MAIN,{flat:2})));if(late())yield;o.push(L('Peanuts','#d9a066',pieces(G.nut,mat('nut',{color:'#ffffff',map:T.nutC,bumpMap:T.skinB,bumpScale:.5,roughness:.4,clearcoat:.6,clearcoatRoughness:.25}),40,MAIN,{flat:2,brown:.8})));if(late())yield;o.push(L('Dried chili','#8e1410',pieces(G.chili,veg('#86140e',{roughness:.35,clearcoat:.8}),18,MAIN,{flat:.4})));if(late())yield;o.push(L('Scallion','#6fae3a',pieces(G.ring,ring(),24,MAIN,{top:1,flat:.25})));if(late())yield;return o},
lomein:function*(){const N={x:0,z:0,rad:.98,h:.3,y:.055,bedK:.22,ns:1};const o=[];o.push(L('Egg noodles','#c9953f',(yield* (function*(){const g=new THREE.Group();g.add(contact(N,1.25,.5),(yield* noodlesG('#cf9446',165,N,.025,{dark:'#6e3a10'})));return g})()),1));if(late())yield;o.push(L('Chicken','#e0b07a',pieces(G.breast,mat('seared',{color:'#c47a36',map:T.searC,bumpMap:T.fiberB,bumpScale:.25,roughness:.45,clearcoat:.7,clearcoatRoughness:.2,envMapIntensity:.3}),8,N,{top:1,flat:.12,sink:.3,spread:.68,s:[.95,1.08]})));if(late())yield;o.push(L('Cabbage','#cfe0a5',pieces(G.cab,veg('#dfe8b8',{roughness:.35}),34,N,{top:1,flat:.2,sink:.5,spread:.82})));if(late())yield;o.push(L('Carrot','#ee7a1f',pieces(G.juls,veg('#ec741c'),26,N,{top:1,flat:.15,sink:.5,spread:.82})));if(late())yield;o.push(L('Red onion','#8e2f62',pieces(G.sliverR,vcol('onion'),14,N,{top:1,flat:.1,sink:.6,spread:.8})));if(late())yield;o.push(L('Scallion','#6fae3a',pieces(G.scal,veg('#5fa634',{side:THREE.DoubleSide}),26,N,{top:1,flat:.3,sink:.3,spread:.75})));if(late())yield;o.push(L('Sesame','#f2ead6',pieces(G.seed,soft('#efe2bf',.4),70,N,{top:1,flat:2,spread:.8})));if(late())yield;return o},
hotcracker:function*(){const N={x:0,z:0,rad:.9,h:.3,y:.12,bedK:.4,ns:1};const o=[];o.push(L('Stir-fried noodles','#d29640',(yield* noodlesG('#d9a04c',130,N,.022,{dark:'#9a3a12'})),1));if(late())yield;o.push(L('Crispy chicken','#c27a35',pieces(G.tender,mat('tender',{color:'#eebc6c',map:T.batC,bumpMap:T.crustB,bumpScale:6,roughness:.5,clearcoat:.9,clearcoatRoughness:.16,envMapIntensity:.5}),7,N,{top:1,flat:.15,s:[.95,1.08],sink:.2,spread:.85,center:.8,brown:.35})));if(late())yield;o.push(L('Green pepper','#3d8b2f',pieces(G.pepStripG,vcol('pep'),14,N,{top:1,flat:.2,sink:.4,spread:.8})));if(late())yield;o.push(L('Yellow pepper','#e8b416',pieces(G.pepStripY,vcol('pep'),8,N,{top:1,flat:.2,sink:.4,spread:.8})));if(late())yield;o.push(L('Carrot','#ee7a1f',pieces(G.juls,veg('#ec741c'),22,N,{top:1,flat:.15,sink:.5,spread:.8})));if(late())yield;o.push(L('Onion','#efe6c8',pieces(G.sliverW,vcol('onion'),12,N,{top:1,flat:.2,sink:.5,spread:.8})));if(late())yield;o.push(L('Chili flakes','#b3201a',pieces(G.bit,veg('#a81a12'),24,N,{top:1,s:[.4,.7],spread:.75})));if(late())yield;return o},
beijing:function*(){const M={...MAIN,h:.36,bedK:.25,pool:.92};const o=[];o.push(L('Steamed rice','#f3efe6',(yield* riceG(RICE)),1));if(late())yield;o.push(L('Sweet chili sauce','#5a2010',(yield* sauceG('#8e2c12',M,'#7e2810')),1));if(late())yield;o.push(L('Crispy beef strips','#7a2c12',pieces(G.beef,mat('beefg',{color:'#b8642a',bumpMap:T.crustB,bumpScale:4,roughness:.4,clearcoat:1,clearcoatRoughness:.14,envMapIntensity:.35}),28,M,{flat:.18,brown:.6,s:[.85,1.05]})));if(late())yield;o.push(L('Onion','#efe6c8',pieces(G.onionW,vcol('onion'),9,M,{flat:.6})));if(late())yield;o.push(L('Bell pepper','#d62b1f',pieces(G.pepSqR,vcol('pep'),9,M,{flat:.5})));if(late())yield;o.push(L('Green pepper','#3d8b2f',pieces(G.pepSqG,vcol('pep'),7,M,{flat:.5})));if(late())yield;o.push(L('Sesame','#f2ead6',pieces(G.seed,soft('#efe2bf',.4),130,M,{top:1,flat:2,spread:.8})));if(late())yield;return o}};
const RIMS={sweetsour:'#c9a24a',beijing:'#2f5fa8'};
let ready=false;
/* ---------- modelled dishes: GLBs built in Blender (tools/blender), loaded when present ---------- */
const GLB={kungpao:'models/kungpao.glb'};
const LAYER_ORDER=[['Steamed rice','#f3efe6',1],['Sauce','#7a3416',1],['Diced chicken','#c48850'],['Peanuts','#d9a066'],['Dried chili','#8e1410'],['Scallion','#6fae3a']];
const SAUCE_NAME={kungpao:'Sichuan sauce'};
const loaded={};
export async function preload(base){const draco=new DRACOLoader();draco.setDecoderPath(base+'draco/');const gl=new GLTFLoader();gl.setDRACOLoader(draco);
await Promise.all(Object.entries(GLB).map(async([id,u])=>{try{loaded[id]=(await gl.loadAsync(base+u)).scene}catch(e){console.warn('3D model for',id,'did not load, using the generated plate',e)}}));draco.dispose();return Object.keys(loaded)}
/* the exported model has a few stray bits (a scallion piece far off the plate, up to 3.8 high) that showed as a pale
   square under the plate as it turned: keep only triangles that sit on the plate */
const trimmed=new WeakMap();
function onPlate(g,o){if(trimmed.has(g))return trimmed.get(g);let out=g;const p=g.attributes.position,ix=g.index;
if(ix){const keep=[],ok=i=>{const x=p.getX(i)+o.x,y=p.getY(i)+o.y,z=p.getZ(i)+o.z;return y<.75&&x*x+z*z<1.55*1.55};
for(let i=0;i<ix.count;i+=3){const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2);if(ok(a)&&ok(b)&&ok(c))keep.push(a,b,c)}
if(keep.length<ix.count){out=g.clone();out.setIndex(keep);out.computeBoundingSphere();out.computeBoundingBox()}}
trimmed.set(g,out);return out}
function fromModel(id){return drain(fromModelG(id))}
function* fromModelG(id){const src=loaded[id].clone(true),root=new THREE.Group(),byName={};
const sh=new THREE.Mesh(new THREE.PlaneGeometry(3.8,3.8).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:T.shadow,transparent:true,depthWrite:false}));sh.position.y=-.03;root.add(sh);
/* the studio light lifts baked colour a little; warm the cooked layers back to how they bake */
const TINT={'Diced chicken':[.92,.7,.5],Peanuts:[.85,.66,.5]};
for(const c of [...src.children]){if(late())yield;const n=c.name.replace(/_/g,' ');c.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;m.material=m.material.clone();m.material.envMapIntensity=n==='Plate'?.85:.55;if(TINT[n])m.material.color.setRGB(...TINT[n]);if(n!=='Plate')m.geometry=onPlate(m.geometry,c.position);
}});byName[n]=c}
/* the model's baked rice read grey and gritty under the studio light (like rice stuck to a dark bowl), and floated a little:
   it gets the same steamed-rice dome as every other plate, in the same place */
if(late())yield;if(byName['Steamed rice']){R=rng(61);hPlate(PLATE_TOP);byName['Steamed rice']=yield* riceG(RICE)}
if(byName.Plate)root.add(byName.Plate);const layers=[];let k=0;
for(const [n,color,base] of LAYER_ORDER){const c=byName[n];if(!c)continue;const g=new THREE.Group();g.add(c);root.add(g);
layers.push({name:n==='Sauce'?(SAUCE_NAME[id]||'Sauce'):n,color,obj:g,base:!!base,lift:0})}
lifts(layers);root.userData.layers=layers;return root}
/* ---------- dumplings: pan-fried pleated crescents (public/photos/dumplings.jpg) ---------- */
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
/* one dumpling, the classic half-moon: a puffed body tapering to two points, the sealed edge
   standing up along the top as a thin crest, and pleats folded down the front face from it.
   Parametric: t runs nose to tail along a curved spine, a runs round the cross-section
   (front, over the crest, back, then the flat fried base). */
function dumplingGeo(seed,meat){const Rd=rng(seed),U=72,V=72,Lh=.44+.03*Rd(),Wd=.2+.015*Rd(),Hd=.17+.02*Rd(),Ch=.075+.015*Rd(),Rb=.62+.15*Rd(),pleats=6+Math.floor(Rd()*2),PI=Math.PI;
const dough=new THREE.Color(meat?'#cfa66a':'#d9b679'),toast=new THREE.Color('#c27428'),fried=new THREE.Color('#9a5820'),deep=new THREE.Color('#6e3a14'),c=new THREE.Color();
const pos=[],col=[],idx=[];
for(let i=0;i<=U;i++){const t=i/U*2-1,e=Math.max(0,1-t*t),tw=Math.pow(e,.55),tb=Math.pow(e,.62),tc=Math.pow(e,.38),phi=t*Lh/Rb;
const ax=Rb*Math.sin(phi),az=Rb*(1-Math.cos(phi)),nx=-Math.sin(phi),nz=Math.cos(phi),u=(t+1)/2;
for(let j=0;j<=V;j++){const a=j/V*2*PI;let lat,up,crest=0;
if(a<=PI){const sa=Math.sin(a),top=Math.exp(-Math.pow((a-PI/2)/.45,2));
/* body, pinched toward the top so the sealed edge stands up out of it */
lat=Wd*tw*Math.cos(a)*(1-.32*top);up=Hd*tb*Math.pow(sa,.85);
/* the crest: a thin raised seam, waving with the pleats */
crest=Math.exp(-Math.pow((a-PI/2)/.13,2));up+=Ch*tc*crest*(1+.18*Math.sin(u*PI*pleats*2));
/* the pleats: folds slanting down the front face from the crest */
const w=Math.exp(-Math.pow((a-.34*PI)/.2,2))*tw,fold=Math.sin(u*PI*pleats*2-(PI/2-a)*2.2);lat+=w*.03*fold*Math.cos(a);up+=w*.022*fold}
else{lat=Wd*tw*Math.cos(a);up=-.006*Math.sin(a-PI)*tw}
pos.push(ax+nx*lat,up,az+nz*lat);
/* pan-fried base, toasty spots on the puffed top, a paler seam */
const f=1-smooth((up+.002)/.07),n1=n3(i*.09+seed,j*.11,seed*.7),sp=n3(i*.6+seed,j*.6,seed+3),spot=a<=PI?smooth((n1-.34)/.2)*(1-crest)*Math.min(1,up/Hd)*(.75+.5*sp):0;
/* pan-fried patches: golden blotches with darker speckles, as in the photo */
c.copy(dough).lerp(toast,Math.min(1,spot)*.9).lerp(fried,Math.max(0,spot-.7)*Math.max(0,sp-.55)*2.5).lerp(fried,f*.95).lerp(deep,f*f*.4);if(crest>.5)c.lerp(new THREE.Color('#f1e2c0'),.35);col.push(c.r,c.g,c.b)}}
for(let i=0;i<U;i++)for(let j=0;j<V;j++){const a=i*(V+1)+j,b=a+V+1;idx.push(a,b,a+1,b,b+1,a+1)}
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
g.translate(-Rb*Math.sin(Lh/Rb)*0,.004,-Rb*(1-Math.cos(Lh/Rb))*.5);g.userData.top=Hd+Ch;return g}
function* dumplingPlateG(o){const meat=o==='meat',grp=new THREE.Group();
const m=mat('dmp'+(meat?'m':'c'),{vertexColors:true,roughness:.5,sheen:.12,sheenRoughness:.6,sheenColor:new THREE.Color('#f3dcae'),clearcoat:.2,clearcoatRoughness:.35,envMapIntensity:.4});
/* matte: a glossy coat here mirrors the overhead studio light */
/* seven round the edge, three in the middle, as they come out of the pan */
/* loosely plated, as by hand: start from rows (2, 3, 3, 2 from the back), scatter each dumpling's spot and angle, then
   nudge them apart until none touch (each is a capsule ~6.7 x 3.2 cm), all stay on the flat of the plate and clear of the dipping dishes */
const DIPS=[[-.34,-.86],[.36,-.83]],offDip=(x,z)=>DIPS.every(([u,w])=>Math.hypot(x-u,z-w)>.27);
/* a loose ring like the owner's photo: seven around the edge following the curve (pleats out), three tumbled in the middle; then relaxed apart */
const spots=[],a0=R()*6.28;for(let i=0;i<7;i++){const t=a0+i/7*6.283+(R()-.5)*.35,r=.64+(R()-.5)*.08;spots.push([r*Math.cos(t),r*Math.sin(t),-t-Math.PI/2+(R()-.5)*.5])}
for(let i=0;i<3;i++){const t=a0+.5+i/3*6.283+(R()-.5)*.6;spots.push([.17*Math.cos(t),.17*Math.sin(t),R()*6.28])}
{const S=.78,HL=.18*S/.78,RC=.155,seg=([x,z,r],k)=>{const u=(k/4*2-1)*HL,w=-.055,c=Math.cos(r),sn=Math.sin(r);return[x+u*c+w*sn,z-u*sn+w*c]};
for(let it=0;it<120;it++){if(late())yield;for(let a=0;a<spots.length;a++){for(let b=a+1;b<spots.length;b++){let best=9,pa,pb;for(let i=0;i<5;i++)for(let j=0;j<5;j++){const A=seg(spots[a],i),B=seg(spots[b],j),d=Math.hypot(A[0]-B[0],A[1]-B[1]);if(d<best){best=d;pa=A;pb=B}}
if(best<RC*2){const dx=(pa[0]-pb[0])/(best||1),dz=(pa[1]-pb[1])/(best||1),m=(RC*2-best)*.5+.002;spots[a][0]+=dx*m;spots[a][1]+=dz*m;spots[b][0]-=dx*m;spots[b][1]-=dz*m}}
for(let i=0;i<5;i++){const P=seg(spots[a],i),r=Math.hypot(P[0],P[1]);if(r>.98-RC){const m=(r-(.98-RC))/r;spots[a][0]-=P[0]*m;spots[a][1]-=P[1]*m}
for(const [u,w] of DIPS){const d=Math.hypot(P[0]-u,P[1]-w),need=.25+RC;if(d<need){spots[a][0]+=(P[0]-u)/d*(need-d);spots[a][1]+=(P[1]-w)/d*(need-d)}}}}}}
/* the plate's surface height at a radius (flat to 1.0, then the rim rises); a dumpling reaching the rim sits up on it instead of sinking in */
const plateY=r=>r<=1?.055:.055+Math.min(1,(r-1)/.24)*.045;
for(let i=0;i<spots.length;i++){const [x,z,rot]=spots[i];if(late())yield;const d=new THREE.Mesh(dumplingGeo(31+i*7,meat),m);d.rotation.y=rot;const s=.76+R()*.04;d.scale.set(s,s*(.95+R()*.1),s);let y=.055;for(const [u,w] of [[-.44,-.28],[.44,-.28],[-.44,.14],[.44,.14]]){const c=Math.cos(rot),sn=Math.sin(rot),wx=x+(u*c+w*sn)*s,wz=z+(-u*sn+w*c)*s;y=Math.max(y,plateY(Math.hypot(wx,wz)))}d.position.set(x,y,z);d.castShadow=d.receiveShadow=true;grp.add(d);
}
/* as in the owner's photo: no lacy skirt, just scallion rings and sesame scattered over the plate and the dumplings */
const gar=new THREE.Group(),SES=G.seed[0],sm=mat('sesame',{color:'#efe2bf',roughness:.4,sheen:.4,sheenColor:new THREE.Color('#fff')}),RING=G.scal[0],rm=veg('#5fa634',{side:THREE.DoubleSide});
const sIn=new THREE.InstancedMesh(SES,sm,140),rIn=new THREE.InstancedMesh(RING,rm,34);let si=0,ri=0;
const onTop=(x,z)=>{let y=.058;for(const d of grp.children){const dx=x-d.position.x,dz=z-d.position.z,c=Math.cos(d.rotation.y),sn=Math.sin(d.rotation.y),u=dx*c-dz*sn,v=dx*sn+dz*c;if(Math.abs(u)<.2&&Math.abs(v)<.1)y=Math.max(y,.055+d.geometry.userData.top*d.scale.y*(1-Math.pow(u/.22,2))*.9)}return y};
for(let i=0;i<140;i++){let x,z;do{const r=1.15*Math.sqrt(R()),a=R()*6.283;x=r*Math.cos(a);z=r*Math.sin(a)}while(!offDip(x,z));dummy.position.set(x,onTop(x,z)+.004,z);dummy.rotation.set(0,R()*6.283,(R()-.5)*.4);dummy.scale.setScalar(.8+.4*R());dummy.updateMatrix();sIn.setMatrixAt(si++,dummy.matrix)}
for(let i=0;i<34;i++){let x,z;do{const r=1.1*Math.sqrt(R()),a=R()*6.283;x=r*Math.cos(a);z=r*Math.sin(a)}while(!offDip(x,z));dummy.position.set(x,onTop(x,z)+.02,z);dummy.rotation.set((R()-.5)*.6,R()*6.283,Math.PI/2+(R()-.5)*.6);dummy.scale.setScalar(.5+.2*R());dummy.updateMatrix();rIn.setMatrixAt(ri++,dummy.matrix)}
sIn.castShadow=rIn.castShadow=true;sIn.receiveShadow=rIn.receiveShadow=true;gar.add(sIn,rIn);grp.add(contact({x:0,y:.055,z:0,rad:1.05},1.15,.22));
return[L(meat?'Meat dumplings':'Chicken dumplings','#efe3c8',grp,1),L('Scallion and sesame','#6fae3a',gar),L('Soy sauce','#5a2a10',dipDish(...DIPS[0],'soy'),1),L('Chili oil','#b8280c',dipDish(...DIPS[1],'chili'),1)]}
/* dipping sauces served with the dumplings: two small porcelain dishes (about 4 cm across) on the plate, soy sauce and chili oil */
function dipDish(x,z,kind){const g=new THREE.Group(),Y=.055;
/* a little straight-walled ramekin: foot, upright wall, thick rounded lip, the sauce sitting well below the rim */
const prof=[[0,0],[.27,0],[.29,.008],[.3,.025],[.31,.2],[.312,.222],[.302,.236],[.285,.236],[.272,.224],[.265,.2],[.262,.06],[.25,.045],[0,.045]].map(([a,b])=>new THREE.Vector2(a,b));
const dg=new THREE.LatheGeometry(prof,72),dp=dg.attributes.position,dc=new Float32Array(dp.count*3),blue=new THREE.Color('#2c4f96'),wh=new THREE.Color('#f8f6f1');
/* a thin blue band just under the lip, as on the owner's sauce dish */
for(let i=0;i<dp.count;i++){const y=dp.getY(i),r=Math.hypot(dp.getX(i),dp.getZ(i)),band=r>.3&&y>.17&&y<.2;const c=band?blue:wh;dc[i*3]=c.r;dc[i*3+1]=c.g;dc[i*3+2]=c.b}dg.setAttribute('color',new THREE.BufferAttribute(dc,3));
const dish=new THREE.Mesh(dg,mat('dip2',{color:'#ffffff',vertexColors:true,roughness:.2,clearcoat:1,clearcoatRoughness:.06,side:THREE.DoubleSide,envMapIntensity:.7}));dish.castShadow=dish.receiveShadow=true;
const soy=kind==='soy',lg=new THREE.CircleGeometry(.264,48,0).rotateX(-Math.PI/2),lp=lg.attributes.position,lc=new Float32Array(lp.count*3);
/* deeper toward the dish wall, where the sauce is thicker and in the wall's shade */
for(let i=0;i<lp.count;i++){const r=Math.hypot(lp.getX(i),lp.getZ(i))/.264,v=1-.45*r*r;lc[i*3]=lc[i*3+1]=lc[i*3+2]=v}lg.setAttribute('color',new THREE.BufferAttribute(lc,3));
const liq=new THREE.Mesh(lg,mat(soy?'soy2':'chilioil2',{color:soy?'#2c1206':'#701404',vertexColors:true,roughness:.3,envMapIntensity:.06,specularIntensity:.25}));liq.position.y=.165;liq.receiveShadow=true;
g.add(contact({x:0,y:0,z:0,rad:.33},1.12,.3),dish,liq);
if(!soy){/* flakes and seeds settle in the oil, a few float at the top */
const fl=new THREE.InstancedMesh(G.bit[0],veg('#5e0e04',{roughness:.3,clearcoat:.6}),46),se=new THREE.InstancedMesh(G.seed[0],soft('#e9d9b0',.4),18);
for(let i=0;i<46;i++){const r=.22*Math.sqrt(R()),a=R()*6.283;dummy.position.set(r*Math.cos(a),.158+R()*.006,r*Math.sin(a));dummy.rotation.set(R()*6,R()*6,R()*6);dummy.scale.set(.9+R()*.6,.5,.9+R()*.6);dummy.updateMatrix();fl.setMatrixAt(i,dummy.matrix)}
for(let i=0;i<18;i++){const r=.2*Math.sqrt(R()),a=R()*6.283;dummy.position.set(r*Math.cos(a),.166,r*Math.sin(a));dummy.rotation.set(0,R()*6,0);dummy.scale.setScalar(.9);dummy.updateMatrix();se.setMatrixAt(i,dummy.matrix)}
g.add(fl,se)}
g.position.set(x,Y,z);g.scale.setScalar(.72);return g}
/* switching a rice dish to noodles: the rice dome goes, a nest of noodles takes its place */
const PLATE_TOP=[[0,.055],[1.0,.055],[1.24,.1],[1.5,.22],[1.6,.268],[1.627,.266]];
function* toNoodlesG(root){const ls=root.userData.layers,i=ls.findIndex(l=>l.name==='Steamed rice');if(i<0)return root;
root.remove(ls[i].obj);R=rng(97);hPlate(PLATE_TOP);const P={...RICE,rad:.52,h:.3,bedK:.55};const g=new THREE.Group();const nd=yield* noodlesG('#cf9446',110,P,.022,{dark:'#6e3a10'});g.add(contact(P,1.25,.45),nd);root.add(g);
ls[i]={name:'Egg noodles',color:'#a8692f',obj:g,base:true,lift:0};return root}
/* opt: the dish's choice, from main.js. 'noodles' swaps the rice; 'meat' is the dumpling filling */
/* "Take it apart": raised layers share a fixed height (top one at most 2.0 above the plate) so even an eight-part dish stays in frame */
function lifts(layers){const up=layers.filter(l=>!l.base),st=Math.min(.34,1.45/Math.max(1,up.length-1));let k=0;for(const l of layers)l.lift=l.base?0:.55+(k++)*st}
function* buildG(id,opt){const m=yield* buildG0(id,opt);yield* fillTexG();return m}
function* buildG0(id,opt){if(!ready){if(!T)makeTextures();if(late())yield;makeGeos();ready=true;if(late())yield}
if(id==='dumplings'){R=rng(41);const root=new THREE.Group();root.add(plate('plate'));const layers=yield* dumplingPlateG(opt);for(const l of layers)root.add(l.obj);lifts(layers);root.userData.layers=layers;return root}
if(loaded[id]){const m=yield* fromModelG(id);return opt==='noodles'?(yield* toNoodlesG(m)):m}
R=rng(id.length*977+id.charCodeAt(0));JOBS=[];const bowl=id==='hotcracker';hPlate(bowl?[[0,.05],[.7,.05],[.95,.16],[1.18,.42],[1.3,.62],[1.33,.645]]:[[0,.055],[1.0,.055],[1.24,.1],[1.5,.22],[1.6,.268],[1.627,.266]]);
const root=new THREE.Group();root.add(plate(bowl?'bowl':'plate',RIMS[id]));if(late())yield;
const layers=yield* RECIPES[id]();if(late())yield;root.add(yield* placeAllG());for(const l of layers)root.add(l.obj);lifts(layers);
JOBS=[];root.userData.layers=layers;return opt==='noodles'?(yield* toNoodlesG(root)):root}
function drain(g){const d=DEAD;DEAD=Infinity;try{let r;do r=g.next();while(!r.done);return r.value}finally{DEAD=d}}
/* one sliced build at a time; any other build first finishes it, so the shared state (random stream, pieces, height map) is never mixed */
let pending=null;function flush(){const p=pending;if(!p)return;pending=null;p.res(drain(p.g))}
export function build(id,opt){flush();return drain(buildG(id,opt))}
/* one slice per frame (a slice runs just after a frame is drawn), so a build never takes a frame's time;
   background builds (bg) also pause while the visitor is touching, scrolling or typing (gate from main.js), so a tap is never kept waiting */
let gate=null;export function setGate(f){gate=f}
export function buildAsync(id,opt,slice=6,bg=false){
/* a build already under way is not rushed through in one go (that held up a frame): it carries on in slices, no longer
   waiting for calm moments, and this one starts when it is done */
if(pending){const q=pending;q.bg=false;q.slice=Math.max(q.slice,slice);/* the same plate already being built (in the background, say): wait for that one, never build it twice */if(q.key===id+'|'+opt)return q.done;return q.done.then(()=>buildAsync(id,opt,slice,bg))}
let res;const done=new Promise(r=>res=r),p={g:buildG(id,opt),res,bg,done,slice,key:id+'|'+opt};pending=p;
const step=()=>{if(pending!==p)return;if(p.bg&&gate&&!gate()){setTimeout(step,120);return}DEAD=performance.now()+p.slice;let r;try{r=p.g.next()}catch(e){DEAD=Infinity;pending=null;throw e}DEAD=Infinity;if(r.done){pending=null;res(r.value)}else requestAnimationFrame(()=>setTimeout(step,0))};step();return done}

/* ---------- lighting and renderer ---------- */
let HDRTEX;
/* packed by tools/hdr.py (it was an EXR, whose decoder held a slow phone up for 200 ms) */
function* hdrG(){const b=atob(HDRI),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
const W=512,H=256,N=W*H,p=unzlibSync(u);yield;for(let k=0;k<3;k++)for(let y=0,i=k*N;y<H;y++)for(let x=0;x<W;x++,i++)p[i]+=(x?p[i-1]:0)+(y?p[i-W]:0)>>1;
const L=new Uint16Array(256);for(let c=1;c<256;c++)L[c]=THREE.DataUtils.toHalfFloat(c<226?.004*Math.pow(1e6,(c-1)/224):-.01*Math.pow(1400,(c-226)/29));
yield;const d=new Uint16Array(N*4);for(let i=0;i<N;i++){const g=p[N+i];d[i*4]=L[p[i]+g&255];d[i*4+1]=L[g];d[i*4+2]=L[p[2*N+i]+g&255];d[i*4+3]=15360}
const t=new THREE.DataTexture(d,W,H,THREE.RGBAFormat,THREE.HalfFloatType);
t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.LinearSRGBColorSpace;t.magFilter=t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;t.flipY=false;t.needsUpdate=true;HDRTEX=t}
/* food photography setup: large warm key from behind-left, cool soft fill from the front, soft shadow on the stage */
export function stageScene(){const s=new THREE.Scene();
const key=new THREE.DirectionalLight('#fff0dc',2.6);key.position.set(-2.2,7,-2.4);key.castShadow=true;key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera,{left:-3.6,right:3.6,top:3.6,bottom:-3.6,near:1,far:15});key.shadow.radius=12;key.shadow.blurSamples=16;key.shadow.bias=-.0005;s.add(key);
const fill=new THREE.DirectionalLight('#eef3ff',.6);fill.position.set(2.6,3,4.6);s.add(fill);
s.add(new THREE.HemisphereLight('#ffffff','#d8d2c8',.35));
const gr=new THREE.Mesh(new THREE.PlaneGeometry(14,14).rotateX(-Math.PI/2),new THREE.ShadowMaterial({opacity:.1}));gr.position.y=-.035;gr.receiveShadow=true;s.add(gr);return s}
/* ONE graphics context for the whole site. Every 3D view (hero, cards, dish window, bag) is a plain 2D canvas: the shared
   renderer draws the view into the top-left corner of its own hidden canvas and the view copies that corner. Shaders and
   textures are compiled and uploaded once, for all views, instead of once per view. */
let CORE=null,ENV=null,CG=null;
/* made in steps so no step holds up a frame: the context, the lighting picture, its shaders, then the reflections. A step that
   yields the renderer has started shaders compiling: coreSteps waits until the graphics card has them. core() finishes
   whatever is left at once, for someone who opens a dish before the steps are through */
function core(){if(CORE)return CORE;CG=CG||coreG();while(!CG.next().done);return CORE}
const shadersIn=async r=>{for(let i=0;i<120&&r.info.programs.some(p=>!p.isReady());i++)await new Promise(f=>setTimeout(f,8))};
export async function coreSteps(pause){CG=CG||coreG();while(!CORE){await pause();if(CORE)break;const s=CG.next();if(s.value)await shadersIn(s.value)}}
function* coreG(){const r=new THREE.WebGLRenderer({canvas:document.createElement('canvas'),antialias:true,alpha:true,powerPreference:'high-performance'});r.setClearColor(0,0);
r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1;r.shadowMap.enabled=true;r.shadowMap.type=THREE.VSMShadowMap;
/* the shadow map (a VSM with blur passes) is the heaviest part of a frame; views ask for it only when something moved */
r.shadowMap.autoUpdate=false;r.setPixelRatio(1);r.setSize(16,16,false);r.setScissorTest(true);
yield;yield* hdrG();yield;const pm=new THREE.PMREMGenerator(r);
/* its shaders are compiled for the kind of target they draw into, else they are made again, with the page waiting, at first use.
   three.js has no public call for the blur one (r160, private names): without them it still works, only less smoothly */
if(pm._allocateTargets){pm._setSize(128);const t=pm._allocateTargets();r.setRenderTarget(t);pm.compileEquirectangularShader();pm._compileMaterial(pm._blurMaterial);r.setRenderTarget(null);yield r;t.dispose()}
ENV=pm.fromEquirectangular(HDRTEX).texture;pm.dispose();CORE=r}
export const coreNow=()=>({R:core(),env:ENV});
export function renderer(canvas,scene,cam){const R=core();scene.environment=ENV;const ctx=canvas.getContext('2d');let pr=1;
const blit=(s,c)=>{const w=canvas.width,h=canvas.height;if(!w||!h)return;if(TEXQ.length)fillTex();const C=R.domElement;
if(C.width<w||C.height<h)R.setSize(Math.max(C.width,w),Math.max(C.height,h),false);const H=C.height;
R.setViewport(0,H-h,w,h);R.setScissor(0,H-h,w,h);R.render(s,c);ctx.clearRect(0,0,w,h);ctx.drawImage(C,0,0,w,h,0,0,w,h)};
return {domElement:canvas,shadowMap:R.shadowMap,core:R,
setPixelRatio(p){pr=p},getPixelRatio(){return pr},setSize(w,h){canvas.width=Math.floor(w*pr);canvas.height=Math.floor(h*pr)},
render:blit,draw(sh=true){if(sh)R.shadowMap.needsUpdate=true;blit(scene,cam)},
compile:(s,c)=>R.compile(s,c),compileAsync:R.compileAsync?(s,c)=>R.compileAsync(s,c):undefined,initTexture:t=>R.initTexture(t)}}
/* the key light's shadow covers a box around the middle; on the wide hero a plate sliding in or out passed its edge and lost
   its shadow along a diagonal line, so the hero's box is sized to the whole visible width (bigger map, same sharpness) */
export function shadowSpan(scene,half){const k=scene.children.find(o=>o.isDirectionalLight&&o.castShadow);if(!k)return;half=Math.max(3.6,half);const c=k.shadow.camera;if(Math.abs(c.right-half)<.05)return;
Object.assign(c,{left:-half,right:half,top:half,bottom:-half});c.updateProjectionMatrix();const ms=half>3.9?2048:1024;if(k.shadow.mapSize.x!==ms){k.shadow.mapSize.set(ms,ms);for(const t of ["map","mapPass"])if(k.shadow[t]){k.shadow[t].dispose();k.shadow[t]=null}}
/* VSM blur is counted in texels, so keep it the same size on the plate */k.shadow.radius=12*(3.6/half)*(ms/1024)}
/* resizing a canvas wipes it, so only resize when the size really changed, and draw again straight away (no blank frame) */
/* sharpness: a fixed cap of 1.5 drew a phone's (3x screen) plates at half their sharpness. Instead each view gets a pixel budget
   about the size of a desktop hero, so small phone views draw at the screen's full density and big desktop ones stay at 1.5 or more */
export function fit(r,cam,el,maxPr=1.5){const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;const pr=Math.min(devicePixelRatio,3,Math.max(maxPr,Math.sqrt(1.6e6/(w*h)))),c=r.domElement;
if(c.width===Math.floor(w*pr)&&c.height===Math.floor(h*pr)&&Math.abs(cam.aspect-w/h)<1e-6)return;r.setPixelRatio(pr);r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
/* pull the camera back on narrow screens so the whole plate stays in frame */
const u=cam.userData;u.k=Math.max(1,(u.minAspect||0)/cam.aspect);if(u.base){cam.position.copy(u.base).multiplyScalar(u.k);cam.lookAt(u.target)}if(r.draw)r.draw()}
