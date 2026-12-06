/* 3D plates. Procedural food built to read like a studio photo:
   pieces stack on each other (no floating confetti), each piece gets baked contact shading,
   sauces are glossy beds, rice is a molded dome with grains lying along it, noodles tangle into nests.
   Rendered directly (no post chain) so it works on integrated GPUs and phones. */
import * as THREE from 'three';
import {EXRLoader} from 'three/addons/loaders/EXRLoader.js';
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
function tex(fn,rep=1,color=false,size=256){const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d'),im=x.createImageData(size,size);
for(let j=0;j<size;j++)for(let i=0;i<size;i++){const v=fn(i/size,j/size),k=(j*size+i)*4,r=Array.isArray(v)?v:[v,v,v];im.data[k]=r[0]*255;im.data[k+1]=r[1]*255;im.data[k+2]=r[2]*255;im.data[k+3]=255}
x.putImageData(im,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;if(color)t.colorSpace=THREE.SRGBColorSpace;return t}
function radial(stops,size=256){const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d'),g=x.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
for(const [o,a] of stops)g.addColorStop(o,'rgba(0,0,0,'+a+')');x.fillStyle=g;x.fillRect(0,0,size,size);return new THREE.CanvasTexture(c)}
let T;
function makeTextures(){const cl=x=>Math.max(0,Math.min(1,x));
T={
/* fried batter: golden base, darker browned ridges, tiny pores */
crustC:tex((u,v)=>{const n=fbm(u,v,5,5),b=Math.pow(fbm(u,v,14,14,3),2.2),p=Math.pow(vn(u,v,46,46),6);return[cl(.86+.22*n-.28*b-.2*p),cl(.76+.22*n-.4*b-.25*p),cl(.6+.2*n-.5*b-.3*p)]},1,true),
crustB:tex((u,v)=>cl(.25+fbm(u,v,12,12,5)*.55+Math.pow(vn(u,v,40,40),3)*.5-Math.pow(vn(u,v,70,70),8)*.6)),
/* pulled meat fibres run along u */
fiberC:tex((u,v)=>{const s=fbm(u,v,2,36,4);return[cl(.78+.35*s),cl(.7+.35*s),cl(.62+.32*s)]},1,true),
fiberB:tex((u,v)=>fbm(u,v,3,48,4)),
/* glazed stoneware: faint iron specks */
cer:tex((u,v)=>{const s=Math.pow(vn(u,v,120,40),18);return[cl(1-.35*s),cl(1-.38*s),cl(1-.42*s)]},1,true,512),
cerB:tex((u,v)=>fbm(u,v,40,12,3)),
sauceB:tex((u,v)=>fbm(u,v,4,4,4),2),
skinB:tex((u,v)=>fbm(u,v,18,18,4)),
nutC:tex((u,v)=>{const n=fbm(u,v,3,10,4),s=Math.pow(vn(u,v,30,10),5);return[cl(.86+.2*n-.25*s),cl(.66+.2*n-.25*s),cl(.44+.16*n-.2*s)]},1,true),
riceB:tex((u,v)=>fbm(u,v,6,24,3)),
shadow:radial([[0,.5],[.45,.24],[.75,.06],[1,0]]),
contact:radial([[0,.55],[.55,.4],[.8,.12],[1,0]])}}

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
function tube(pts,segs,rad,radial=8,flat=1){const c=new THREE.CatmullRomCurve3(pts);const fr=c.computeFrenetFrames(segs,false);const P=new THREE.Vector3();
const pos=[],uv=[],idx=[];
for(let i=0;i<=segs;i++){const t=i/segs;c.getPointAt(t,P);const r=rad(t),N=fr.normals[i],B=fr.binormals[i];
for(let j=0;j<=radial;j++){const a=j/radial*6.2832,cs=Math.cos(a)*r,sn=Math.sin(a)*r*flat;pos.push(P.x+cs*N.x+sn*B.x,P.y+cs*N.y+sn*B.y,P.z+cs*N.z+sn*B.z);uv.push(t,j/radial)}}
for(let i=0;i<segs;i++)for(let j=0;j<radial;j++){const a=i*(radial+1)+j,b=a+radial+1;idx.push(a,b,a+1,b,b+1,a+1)}
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g}
function strand(seed,len,r,o={}){const R=rng(seed),pts=[];for(let i=0;i<6;i++)pts.push(new THREE.Vector3(-len/2+len*i/5,(R()-.5)*(o.wy??.03),(R()-.5)*(o.wz??.05)));
return tube(pts,o.segs||28,t=>r*(o.taper?1-o.taper*t:1)*(.85+.3*n3(t*6+seed,seed,0))*capT(t),o.radial||8,o.flat??1)}
/* cut vegetable slab: rounded irregular square, curved like the vegetable wall it came from */
function slab(w,th,d,k,seed){const g=new THREE.BoxGeometry(w,th,d,12,1,10);const p=g.attributes.position;
for(let i=0;i<p.count;i++){let x=p.getX(i),z=p.getZ(i);const nx=x/(w/2),nz=z/(d/2),sq=1-.16*Math.pow(Math.abs(nx*nz),2),j=1+.09*(n3(x*9+seed,z*9,seed)-.5);x*=sq*j;z*=sq*j;p.setX(i,x);p.setZ(i,z)}
return uvSphere(bend(g,k,k*.25))}

let G;
function makeGeos(){const ico=(r,d)=>new THREE.IcosahedronGeometry(r,d);G={
chunk:[1,2,3].map((s,i)=>displace(ico(.1,6).scale(...[[1.05,.78,.9],[1.2,.72,.85],[.92,.84,1.05]][i]),[[.04,4.5],[.02,11],[.008,30]],s)),
nug:[4,5,6].map(s=>{const g=new THREE.BoxGeometry(.095,.072,.085,8,8,8);const p=g.attributes.position,v=new THREE.Vector3();
for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const l=v.length();v.lerp(v.clone().normalize().multiplyScalar(l*.8),.45);p.setXYZ(i,v.x,v.y,v.z)}return displace(g,[[.006,16],[.003,40]],s)}),
shred:[11,12,13,14,15].map(s=>strand(s,.13+.05*(s%3),.021,{flat:.45,wy:.012,wz:.018,radial:9})),
strip:[1,2,3].map((s,i)=>bend(displace(new THREE.CapsuleGeometry(.036,.22,6,14).rotateZ(Math.PI/2).scale(1,.72,1.25),[[.014,12],[.008,30]],s+9),[1.1,-.8,.5][i])),
pepSq:[[.15,.12,2.2],[.13,.11,2.6],[.17,.12,1.8]].map(([w,d,k],i)=>slab(w,.016,d,k,i)),
pepStrip:[[.26,1.4],[.22,-1]].map(([w,k],i)=>slab(w,.014,.03,k,i+5)),
petal:[[.2,.05,4],[.16,.045,5]].map(([w,d,k],i)=>slab(w,.011,d,k,i+8)),
ear:[5,6].map(s=>{const g=new THREE.CircleGeometry(.1,40,0,6.2832).rotateX(-Math.PI/2);const p=g.attributes.position;
for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),a=Math.atan2(z,x),k=1+.25*(n3(Math.cos(a)*2+s,Math.sin(a)*2,s)-.5)*2;const rr=Math.hypot(x,z)/.1;p.setXYZ(i,x*k,.012*Math.sin(a*3+s)*rr+.02*rr*rr,z*k)}g.computeVertexNormals();return g}),
bit:[displace(ico(.028,2),[[.008,30]],6)],
jul:[bend(new THREE.BoxGeometry(.18,.018,.018,10,1,1),.6)],
pine:[displace(new THREE.CylinderGeometry(.12,.12,.075,3,3,false,0,Math.PI/2.6),[[.006,18]],7)],
slice:[displace(new THREE.CylinderGeometry(.056,.06,.02,28,1),[[.003,30]],3)],
nut:[1,2].map(s=>displace(new THREE.SphereGeometry(.043,20,14).scale(1,.78,1.32),[[.003,30]],s)),
chili:[21,22,23].map(s=>strand(s,.15+.02*(s%2),.024,{flat:.7,taper:.55,wz:.06})),
ring:[new THREE.CylinderGeometry(.022,.022,.026,18,1,true)],
greens:[31,32].map(s=>strand(s,.12,.011,{flat:.4,radial:6})),
bean:[41,42].map(s=>strand(s,.26,.019,{wz:.04,segs:24})),
leaf:[8,9].map(s=>{const g=new THREE.PlaneGeometry(.24,.17,12,9).rotateX(-Math.PI/2);const p=g.attributes.position;
for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,.035*Math.sin(x*28+s)*Math.cos(z*22)+.12*z*z*8-.6*x*x)}g.computeVertexNormals();return g}),
seed:[new THREE.SphereGeometry(.011,8,5).scale(1,.55,1.7)],
grain:new THREE.CapsuleGeometry(.014,.054,3,8).rotateZ(Math.PI/2).scale(1,.82,1)};
for(const k in G)for(const g of [].concat(G[k]))g.computeBoundingBox()}

/* ---------- materials ---------- */
const mats={};
function mat(key,o){return mats[key]||(mats[key]=new THREE.MeshPhysicalMaterial({envMapIntensity:.85,...o}))}
const glazed=(c,o={})=>mat('gz'+c,{color:c,map:T.crustC,bumpMap:T.crustB,bumpScale:5,roughness:.62,clearcoat:1,clearcoatRoughness:.2,...o});
const seared=c=>mat('se'+c,{color:c,map:T.fiberC,bumpMap:T.fiberB,bumpScale:3,roughness:.5,clearcoat:.85,clearcoatRoughness:.22});
const veg=(c,o={})=>mat('vg'+c+(o.side||''),{color:c,bumpMap:T.skinB,bumpScale:.5,roughness:.3,clearcoat:1,clearcoatRoughness:.1,...o});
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
function placeAll(){JOBS.sort((a,b)=>a.late-b.late||a.key-b.key);const placed=[];HF0=HF.slice();
for(const j of JOBS){const {p,o,geo}=j;const [s0,s1]=o.s||[.85,1.15],sc=s0+(s1-s0)*R(),fl=o.flat??.35;
dummy.position.set(0,0,0);dummy.rotation.set((R()-.5)*Math.PI*fl,R()*6.283,(R()-.5)*Math.PI*fl);dummy.scale.setScalar(sc);dummy.updateMatrix();
const S=samp(geo),n=S.length/3,T3=new Float32Array(S.length);let lo=1e9,hi=-1e9,rad=0;
for(let k=0;k<n;k++){_v.set(S[k*3],S[k*3+1],S[k*3+2]).applyMatrix4(dummy.matrix);T3[k*3]=_v.x;T3[k*3+1]=_v.y;T3[k*3+2]=_v.z;if(_v.y<lo)lo=_v.y;if(_v.y>hi)hi=_v.y;rad=Math.max(rad,Math.hypot(_v.x,_v.z))}
/* gravity: try a few spots, keep the one where the piece comes to rest lowest relative to the mound */
let x,z,rest,best=1e9;for(let c=0,ok=0;c<16&&ok<(o.top?2:4);c++){const rr=p.rad*(o.spread??.92)*Math.pow(R(),o.center??.5),a=R()*6.283;let cx=p.x+rr*Math.cos(a),cz=p.z+rr*Math.sin(a);[cx,cz]=slide(cx,cz,p);
const av=p.avoid;if(av&&Math.hypot(cx-av.x,cz-av.z)<av.rad+.1)continue;ok++;
let touch=-1e9;for(let k=0;k<n;k++){const h=hAt(cx+T3[k*3],cz+T3[k*3+2])-(T3[k*3+1]-lo);if(h>touch)touch=h}
const k0=hk(cx,cz),rise=touch-(k0<0?0:HF0[k0]);if(rise<best){best=rise;x=cx;z=cz;rest=touch}}
const sink=Math.min((o.sink??.3)*(hi-lo),.035),py=rest-lo-sink;dummy.position.set(x,py,z);dummy.updateMatrix();j.m.setMatrixAt(j.i,dummy.matrix);
for(let k=0;k<n;k++)hPut(x+T3[k*3],z+T3[k*3+2],py+T3[k*3+1]);
placed.push({x,z,y:py+(lo+hi)/2,r:rad*.8,t:(hi-lo)/2,j})}
/* baked contact shading: pieces with others resting on them get darker */
for(const a of placed){let occ=0;for(const b of placed){if(b===a||b.y<=a.y+a.t*.4)continue;const d=Math.hypot(a.x-b.x,a.z-b.z),Q=(a.r+b.r)*.95;if(d<Q)occ+=1-d/Q}
const o=a.j.o,ao=.5+.5/(1+.8*occ),l=(1-R()*(o.vary??.18))*ao,w=R()*(o.brown??.4);tmpC.setRGB(l,l*(1-.07*w),l*(1-.15*w));a.j.m.setColorAt(a.j.i,tmpC)}
for(const m of new Set(JOBS.map(j=>j.m))){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingBox();m.computeBoundingSphere()}}

function contact(p,k=1.3,op=.55){const m=new THREE.Mesh(new THREE.PlaneGeometry(p.rad*2*k,p.rad*2*k).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:T.contact,transparent:true,opacity:op,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
m.position.set(p.x,p.y+.002,p.z);m.renderOrder=1;return m}
/* sauce: a glossy pool with a rounded meniscus plus a sauced bed that gives the pile its body */
function sauce(color,p,bedColor){const grp=new THREE.Group();const g=new THREE.RingGeometry(0,1,160,18),pos=g.attributes.position,k0=R()*6;
for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),r=Math.hypot(x,y),a=Math.atan2(y,x),k=(1+.05*Math.sin(a*4+k0)+.03*Math.sin(a*7+k0*2)+.02*Math.sin(a*13))*p.rad*1.12;
pos.setXYZ(i,x*k,.004+.008*sm(Math.min(1,(1-r)/.22)),-y*k)}g.computeVertexNormals();
const pool=new THREE.Mesh(g,mat('po'+color,{color,bumpMap:T.sauceB,bumpScale:.3,roughness:.18,clearcoat:1,clearcoatRoughness:.08,envMapIntensity:.7}));pool.position.set(p.x,p.y,p.z);pool.receiveShadow=true;hMesh(g,p.x,p.y,p.z,2);pool.material.polygonOffset=true;pool.material.polygonOffsetFactor=-1;
grp.add(contact(p,1.35,.5),pool,bedMesh(bedColor||color,p));return grp}
function bedMesh(color,p,k=.97){const prof=[];for(let i=0;i<=24;i++){const d=p.rad*k*i/24;prof.unshift(new THREE.Vector2(d,bedH(d,p)+.004))}
const bed=new THREE.Mesh(displace(new THREE.LatheGeometry(prof,96),[[.028,7],[.01,20]],3,(x,y)=>Math.min(1,Math.max(0,(y-p.y-.006)/.06))),mat('bd'+color,{color,bumpMap:T.crustB,bumpScale:3,roughness:.35,clearcoat:1,clearcoatRoughness:.12}));
bed.position.set(p.x,p.y,p.z);bed.castShadow=bed.receiveShadow=true;hMesh(bed.geometry,p.x,p.y,p.z,2);return bed}
/* steamed rice: molded dome, grains lie along its surface */
function rice(p){const grp=new THREE.Group();const H=d=>p.h*Math.pow(Math.max(0,1-(d/p.rad)**2.3),.5);
const prof=[];for(let i=0;i<=30;i++){const d=p.rad*.985*i/30;prof.unshift(new THREE.Vector2(d,H(d)*.97))}
const dome=new THREE.Mesh(displace(new THREE.LatheGeometry(prof,80),[[.012,10]],2,(x,y)=>Math.min(1,y/.05)),mat('rdome',{color:'#f3eee4',roughness:.6,emissive:'#26231e'}));dome.position.set(p.x,p.y,p.z);dome.receiveShadow=dome.castShadow=true;hMesh(dome.geometry,p.x,p.y,p.z,2,.014);
const N=2800,m=new THREE.InstancedMesh(G.grain,mat('rice',{color:'#fffdf7',bumpMap:T.riceB,bumpScale:.4,roughness:.4,clearcoat:.35,clearcoatRoughness:.3,sheen:.7,sheenColor:new THREE.Color('#ffffff'),emissive:'#2c2a24',envMapIntensity:1}),N);
const yaw=new THREE.Quaternion(),tilt=new THREE.Euler();
for(let i=0;i<N;i++){const d=p.rad*Math.sqrt(R())*.995,a=R()*6.283,e=.002,s=(H(d+e)-H(Math.max(0,d-e)))/(2*e);
_n.set(-s*Math.cos(a),1,-s*Math.sin(a)).normalize();_q.setFromUnitVectors(UP,_n);yaw.setFromAxisAngle(UP,R()*6.283);tilt.set((R()-.5)*.9,0,(R()-.5)*.9);
dummy.quaternion.copy(_q).multiply(yaw).multiply(new THREE.Quaternion().setFromEuler(tilt));
dummy.position.set(p.x+d*Math.cos(a),p.y+H(d)+.004+R()*.012,p.z+d*Math.sin(a)).addScaledVector(_n,.004);dummy.scale.setScalar(.85+.3*R());dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
const l=.9+.1*R();tmpC.setRGB(l,l*.995,l*.975);m.setColorAt(i,tmpC)}
m.receiveShadow=true;m.computeBoundingBox();m.computeBoundingSphere();grp.add(contact(p,1.3,.45),dome,m);return grp}
/* noodles: strands wander and pile on top of each other into a nest */
function noodles(color,n,p,thick=.017){const gs=[],base=new THREE.Color(color);const merged=new THREE.Group();merged.add(bedMesh(base.clone().multiplyScalar(.55).getStyle(),p,.74));
for(let i=0;i<n;i++){let a=R()*6.283,r=p.rad*Math.sqrt(R())*.85,x=p.x+r*Math.cos(a),z=p.z+r*Math.sin(a),hd=R()*6.283;const pts=[],th=thick*(.85+.3*R());
for(let k=0;k<28;k++){/* rest on the highest point under the strand's width */let y=0;for(const [dx,dz] of [[0,0],[th,0],[-th,0],[0,th],[0,-th]])y=Math.max(y,hAt(x+dx,z+dz));
const dd=Math.hypot(x-p.x,z-p.z),cap=p.y+p.h*Math.sqrt(Math.max(0,1-(dd/(p.rad*.95))**2));pts.push(new THREE.Vector3(x,Math.min(y,cap)+th*.75,z));hd+=(R()-.5)*.6;let nx=x+Math.cos(hd)*.055,nz=z+Math.sin(hd)*.055;
if(Math.hypot(nx-p.x,nz-p.z)>p.rad*.9){hd=Math.atan2(p.z-z,p.x-x)+(R()-.5)*1.2;nx=x+Math.cos(hd)*.055;nz=z+Math.sin(hd)*.055}x=nx;z=nz}
const g=tube(pts,110,t=>th*capT(t,.02),7);hMesh(g,0,0,0,0);const c=base.clone().multiplyScalar(.8+.28*R()),cols=new Float32Array(g.attributes.position.count*3);
for(let k=0;k<cols.length;k+=3){const ao=.75+.25*Math.min(1,(g.attributes.position.array[k+1]-p.y)/(p.h*.8));cols[k]=c.r*ao;cols[k+1]=c.g*ao;cols[k+2]=c.b*ao}
g.setAttribute('color',new THREE.BufferAttribute(cols,3));gs.push(g)}
for(let i=0;i<gs.length;i+=30){const part=gs.slice(i,i+30);const geo=part.length>1?mergeGeos(part):part[0];
const m=new THREE.Mesh(geo,mat('nd'+thick,{vertexColors:true,bumpMap:T.riceB,bumpScale:.5,roughness:.35,clearcoat:.9,clearcoatRoughness:.16}));m.castShadow=m.receiveShadow=true;merged.add(m)}return merged}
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
const RECIPES={
yuxiang:()=>[L('Steamed rice','#f3efe6',rice(RICE),1),L('Yuxiang sauce','#9c3a17',sauce('#6b1f0a',MAIN,'#5a1c0a'),1),
L('Shredded chicken','#c98a4b',pieces(G.shred,seared('#a5602f'),280,MAIN,{flat:.25,s:[.75,1.25]})),L('Wood ear mushroom','#2b2220',pieces(G.ear,veg('#140d09',{side:THREE.DoubleSide,roughness:.45,envMapIntensity:.15,clearcoat:.4,clearcoatRoughness:.25}),16,MAIN,{flat:.3})),
L('Bell pepper','#d62b1f',pieces(G.pepStrip,veg('#c91d12'),56,MAIN,{flat:.3})),L('Ginger','#e9cf86',pieces(G.jul,soft('#e2c477',.45),16,MAIN)),
L('Garlic','#efe4c4',pieces(G.bit,soft('#efe3c3',.45),20,MAIN,{top:1,s:[.7,1]})),L('Scallion','#6fae3a',pieces(G.ring,ring(),22,MAIN,{top:1,flat:.25}))],
sweetsour:()=>{const M={...MAIN,bedK:.36};return[L('Steamed rice','#f3efe6',rice(RICE),1),L('Sweet and sour sauce','#d4502a',sauce('#d8390f',M,'#b8330f'),1),
L('Crispy chicken','#d98b3a',pieces(G.chunk,glazed('#f2852e'),46,M,{flat:2,s:[.85,1.1],center:.6})),L('Pineapple','#f3c623',pieces(G.pine,veg('#f2c02a',{roughness:.25}),12,M,{flat:2})),
L('Bell pepper','#d62b1f',pieces(G.pepSq,veg('#d0251a'),12,M,{flat:.5})),L('Green pepper','#3d8b2f',pieces(G.pepSq,veg('#3f8a2c'),8,M,{flat:.5})),
L('Onion','#efe2d6',pieces(G.petal,soft('#f1e6da',.3,{clearcoat:.6}),10,M,{flat:.6})),L('Sesame','#f2ead6',pieces(G.seed,soft('#eadcb8',.4),60,M,{top:1,flat:2,spread:.7}))]},
kungpao:()=>[L('Steamed rice','#f3efe6',rice(RICE),1),L('Sichuan sauce','#7a3416',sauce('#5e230e',MAIN,'#5a240f'),1),
L('Diced chicken','#c48850',pieces(G.nug,seared('#9a5226'),90,MAIN,{flat:2})),L('Peanuts','#d9a066',pieces(G.nut,mat('nut',{color:'#ffffff',map:T.nutC,bumpMap:T.skinB,bumpScale:.5,roughness:.4,clearcoat:.6,clearcoatRoughness:.25}),40,MAIN,{flat:2,brown:.8})),
L('Dried chili','#8e1410',pieces(G.chili,veg('#86140e',{roughness:.35,clearcoat:.8}),18,MAIN,{flat:.4})),L('Scallion','#6fae3a',pieces(G.ring,ring(),24,MAIN,{top:1,flat:.25}))],
lomein:()=>{const N={x:0,z:0,rad:.98,h:.56,y:.055,bedK:.5};return[L('Egg noodles','#a8692f',(()=>{const g=new THREE.Group();g.add(contact(N,1.25,.5),noodles('#b9793a',110,N));return g})(),1),
L('Chicken','#c98a4b',pieces(G.shred,seared('#cf9a62'),36,N,{top:1,flat:.2,sink:.4,spread:.8})),L('Cabbage','#cfe0a5',pieces(G.leaf,veg('#d3e0a4',{side:THREE.DoubleSide,roughness:.35}),14,N,{top:1,flat:.15,sink:.5,spread:.75})),
L('Carrot','#ee7a1f',pieces(G.jul,veg('#ec7a1e'),22,N,{top:1,flat:.15,sink:.5,spread:.78})),L('Scallion','#6fae3a',pieces(G.greens,veg('#5d9e32'),20,N,{top:1,flat:.2,sink:.5,spread:.78}))]},
hotcracker:()=>{const N={x:0,z:0,rad:.88,h:.5,y:.12,bedK:.6};return[L('Stir-fried noodles','#d29640',noodles('#c4692a',110,N,.016),1),
L('Crispy chicken','#c27a35',pieces(G.chunk,glazed('#d8782c'),16,N,{top:1,flat:2,s:[.8,1]})),L('Green pepper','#3d8b2f',pieces(G.pepSq,veg('#3f8d2f'),12,N,{top:1,flat:.5})),
L('Green beans','#4f8f2c',pieces(G.bean,veg('#4c8b2a'),10,N,{top:1,flat:.15,sink:.45,spread:.75})),L('Carrot','#ee7a1f',pieces(G.jul,veg('#ec7a1e'),14,N,{top:1,flat:.15,sink:.5,spread:.78})),
L('Chili flakes','#b3201a',pieces(G.bit,veg('#b01c14'),30,N,{top:1,s:[.4,.7],spread:.8}))]},
beijing:()=>[L('Steamed rice','#f3efe6',rice(RICE),1),L('Sweet chili sauce','#5a2010',sauce('#4e1a0c',MAIN,'#4a1a0c'),1),
L('Crispy beef strips','#5a2a14',pieces(G.strip,glazed('#4a1a0a',{roughness:.5,bumpScale:1.5,clearcoatRoughness:.25}),56,MAIN,{flat:.4})),L('Onion','#e8d6dd',pieces(G.petal,soft('#eedfe2',.3,{clearcoat:.6}),10,MAIN,{flat:.6})),
L('Bell pepper','#d62b1f',pieces(G.pepSq,veg('#cf2418'),10,MAIN,{flat:.5})),L('Green pepper','#3d8b2f',pieces(G.pepSq,veg('#3f8d2f'),6,MAIN,{flat:.5})),
L('Sesame','#f2ead6',pieces(G.seed,soft('#eadcb8',.4),50,MAIN,{top:1,flat:2,spread:.7}))]};
const RIMS={sweetsour:'#c9a24a',beijing:'#2f5fa8'};
let ready=false;
/* ---------- modelled dishes: GLBs built in Blender (tools/blender), loaded when present ---------- */
const GLB={kungpao:'models/kungpao.glb'};
const LAYER_ORDER=[['Steamed rice','#f3efe6',1],['Sauce','#7a3416',1],['Diced chicken','#c48850'],['Peanuts','#d9a066'],['Dried chili','#8e1410'],['Scallion','#6fae3a']];
const SAUCE_NAME={kungpao:'Sichuan sauce'};
const loaded={};
export async function preload(base){const draco=new DRACOLoader();draco.setDecoderPath(base+'draco/');const gl=new GLTFLoader();gl.setDRACOLoader(draco);
await Promise.all(Object.entries(GLB).map(async([id,u])=>{try{loaded[id]=(await gl.loadAsync(base+u)).scene}catch(e){console.warn('3D model for',id,'did not load, using the generated plate',e)}}));draco.dispose();return Object.keys(loaded)}
function fromModel(id){const src=loaded[id].clone(true),root=new THREE.Group(),byName={};
const sh=new THREE.Mesh(new THREE.PlaneGeometry(3.8,3.8).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:T.shadow,transparent:true,depthWrite:false}));sh.position.y=-.03;root.add(sh);
/* the studio light lifts baked colour a little; warm the cooked layers back to how they bake */
const TINT={'Diced chicken':[.92,.7,.5],Peanuts:[.85,.66,.5]};
for(const c of [...src.children]){const n=c.name.replace(/_/g,' ');c.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;m.material=m.material.clone();m.material.envMapIntensity=n==='Plate'?.85:.55;if(TINT[n])m.material.color.setRGB(...TINT[n])}});byName[n]=c}
if(byName.Plate)root.add(byName.Plate);const layers=[];let k=0;
for(const [n,color,base] of LAYER_ORDER){const c=byName[n];if(!c)continue;const g=new THREE.Group();g.add(c);root.add(g);
layers.push({name:n==='Sauce'?(SAUCE_NAME[id]||'Sauce'):n,color,obj:g,base:!!base,lift:base?0:.55+(k++)*.34})}
root.userData.layers=layers;return root}
/* ---------- dumplings: pleated crescents on a lacy crisp skirt (docs/refs/dishes-overhead.jpg) ---------- */
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
/* one dumpling, the classic half-moon: a puffed body tapering to two points, the sealed edge
   standing up along the top as a thin crest, and pleats folded down the front face from it.
   Parametric: t runs nose to tail along a curved spine, a runs round the cross-section
   (front, over the crest, back, then the flat fried base). */
function dumplingGeo(seed,meat){const Rd=rng(seed),U=72,V=72,Lh=.44+.03*Rd(),Wd=.2+.015*Rd(),Hd=.17+.02*Rd(),Ch=.075+.015*Rd(),Rb=.62+.15*Rd(),pleats=6+Math.floor(Rd()*2),PI=Math.PI;
const dough=new THREE.Color(meat?'#d9b67c':'#e4c88f'),toast=new THREE.Color('#cf8338'),fried=new THREE.Color('#9a5820'),deep=new THREE.Color('#6e3a14'),c=new THREE.Color();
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
const f=1-smooth((up+.002)/.07),n1=(Math.sin(i*.37+seed)*Math.sin(j*.29+seed*2)+Math.sin(i*.21-j*.17+seed))/2,spot=a<=PI?smooth((n1-.2)/.35)*(1-crest)*Math.min(1,up/Hd):0;
c.copy(dough).lerp(toast,spot*.95).lerp(fried,f*.95).lerp(deep,f*f*.4);if(crest>.5)c.lerp(new THREE.Color('#f1e2c0'),.35);col.push(c.r,c.g,c.b)}}
for(let i=0;i<U;i++)for(let j=0;j<V;j++){const a=i*(V+1)+j,b=a+V+1;idx.push(a,b,a+1,b,b+1,a+1)}
const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
g.translate(-Rb*Math.sin(Lh/Rb)*0,.004,-Rb*(1-Math.cos(Lh/Rb))*.5);g.userData.top=Hd+Ch;return g}
/* the skirt: starch and oil fried into a lattice. A canvas texture with holes, cut out by alphaTest */
let LACE;
function laceTex(){if(LACE)return LACE;const S=512,cv=document.createElement('canvas');cv.width=cv.height=S;const x=cv.getContext('2d'),Rl=rng(5);
const pts=[];for(let gy=0;gy<14;gy++)for(let gx=0;gx<14;gx++)pts.push([(gx+.5+(Rl()-.5)*.8)*S/14,(gy+.5+(Rl()-.5)*.8)*S/14]);
x.lineCap='round';
for(const [px,py] of pts)for(const [qx,qy] of pts){const d=Math.hypot(px-qx,py-qy);if(d>0&&d<S/14*1.35&&px<qx+.01){
const r=Math.hypot(px-S/2,py-S/2)/(S/2);if(r>.97)continue;x.strokeStyle='rgba(255,255,255,'+(1-r*r*.35)+')';x.lineWidth=(11+Rl()*8)*(1-r*.45);x.beginPath();x.moveTo(px,py);x.lineTo(qx,qy);x.stroke()}}
/* a solid crust where it meets the dumplings, open lace toward the rim */
const gr=x.createRadialGradient(S/2,S/2,0,S/2,S/2,S/2);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.16,'rgba(255,255,255,.9)');gr.addColorStop(.26,'rgba(255,255,255,0)');x.fillStyle=gr;x.fillRect(0,0,S,S);
LACE=new THREE.CanvasTexture(cv);LACE.colorSpace=THREE.SRGBColorSpace;return LACE}
function dumplingPlate(o){const meat=o==='meat',grp=new THREE.Group(),skirt=new THREE.Group();
const m=mat('dmp'+(meat?'m':'c'),{vertexColors:true,roughness:.48,sheen:.25,sheenRoughness:.5,sheenColor:new THREE.Color('#fff2d8'),clearcoat:.15,clearcoatRoughness:.4,envMapIntensity:.5});
/* matte: a glossy coat here mirrors the overhead studio light and the lattice turns white */
const SCAL=new THREE.BoxGeometry(.035,.016,.035),scm=mat('scal',{color:'#6fae3a',roughness:.4,clearcoat:.3});
const lace=mat('lace',{color:'#a8662a',map:laceTex(),alphaTest:.4,roughness:.75,envMapIntensity:.35,side:THREE.DoubleSide});
/* seven round the edge, three in the middle, as they come out of the pan */
const spots=[];for(let i=0;i<7;i++){const a=i/7*Math.PI*2+.3;spots.push([Math.cos(a)*.86,Math.sin(a)*.86,a+Math.PI/2+(R()-.5)*.3])}
for(let i=0;i<3;i++){const a=i/3*Math.PI*2+1;spots.push([Math.cos(a)*.3,Math.sin(a)*.3,a+Math.PI/2+(R()-.5)*.5])}
spots.forEach(([x,z,rot],i)=>{const d=new THREE.Mesh(dumplingGeo(31+i*7,meat),m);d.position.set(x,.055,z);d.rotation.y=rot;const s=.95+R()*.12;d.scale.set(s,s*(.95+R()*.1),s);d.castShadow=d.receiveShadow=true;grp.add(d);
if(R()<.7)for(let k=0;k<2;k++){const sc=new THREE.Mesh(SCAL,scm);const off=(R()-.5)*.28;sc.position.set(x+Math.cos(rot)*off,.055+d.geometry.userData.top*s*.82,z-Math.sin(rot)*off);sc.rotation.set(R()*3,R()*3,R()*3);grp.add(sc)}
if(R()<.8){const sk=new THREE.Mesh(new THREE.CircleGeometry(.4+R()*.14,40).rotateX(-Math.PI/2),lace);sk.position.set(x*.82,.06,z*.82);sk.rotation.y=R()*6;sk.receiveShadow=true;skirt.add(sk)}});
skirt.add(contact({x:0,y:.055,z:0,rad:1.05},1.15,.45));
return[L('Crispy skirt','#c8873a',skirt,1),L(meat?'Meat dumplings':'Chicken dumplings','#efe3c8',grp)]}
/* switching a rice dish to noodles: the rice dome goes, a nest of noodles takes its place */
const PLATE_TOP=[[0,.055],[1.0,.055],[1.24,.1],[1.5,.22],[1.6,.268],[1.627,.266]];
function toNoodles(root){const ls=root.userData.layers,i=ls.findIndex(l=>l.name==='Steamed rice');if(i<0)return root;
root.remove(ls[i].obj);R=rng(97);hPlate(PLATE_TOP);const P={...RICE,rad:.5,h:.36,bedK:.45};const g=new THREE.Group();g.add(contact(P,1.25,.45),noodles('#b9793a',46,P,.016));root.add(g);
ls[i]={name:'Egg noodles',color:'#a8692f',obj:g,base:true,lift:0};return root}
/* opt: the dish's choice, from main.js. 'noodles' swaps the rice; 'meat' is the dumpling filling */
export function build(id,opt){if(!ready){makeTextures();makeGeos();ready=true}
if(id==='dumplings'){R=rng(41);const root=new THREE.Group();root.add(plate('plate'));const layers=dumplingPlate(opt);let k=0;for(const l of layers){root.add(l.obj);l.lift=l.base?0:.55+(k++)*.34}root.userData.layers=layers;return root}
if(loaded[id])return opt==='noodles'?toNoodles(fromModel(id)):fromModel(id);
R=rng(id.length*977+id.charCodeAt(0));JOBS=[];const bowl=id==='hotcracker';hPlate(bowl?[[0,.05],[.7,.05],[.95,.16],[1.18,.42],[1.3,.62],[1.33,.645]]:[[0,.055],[1.0,.055],[1.24,.1],[1.5,.22],[1.6,.268],[1.627,.266]]);
const root=new THREE.Group();root.add(plate(bowl?'bowl':'plate',RIMS[id]));
const layers=RECIPES[id]();placeAll();let k=0;for(const l of layers){root.add(l.obj);l.lift=l.base?0:.55+(k++)*.34}
JOBS=[];root.userData.layers=layers;return opt==='noodles'?toNoodles(root):root}

/* ---------- lighting and renderer ---------- */
let HDRTEX;
function hdr(){if(HDRTEX)return HDRTEX;const b=atob(HDRI),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
const d=new EXRLoader().parse(u.buffer);const t=new THREE.DataTexture(d.data,d.width,d.height,d.format,d.type);
t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.LinearSRGBColorSpace;t.magFilter=t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;t.flipY=false;t.needsUpdate=true;return HDRTEX=t}
/* food photography setup: large warm key from behind-left, cool soft fill from the front, soft shadow on the stage */
export function stageScene(){const s=new THREE.Scene();
const key=new THREE.DirectionalLight('#fff0dc',2.6);key.position.set(-3,5.6,-3.2);key.castShadow=true;key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera,{left:-2.4,right:2.4,top:2.4,bottom:-2.4,near:1,far:15});key.shadow.radius=4.5;key.shadow.blurSamples=12;key.shadow.bias=-.0005;s.add(key);
const fill=new THREE.DirectionalLight('#eef3ff',.6);fill.position.set(2.6,3,4.6);s.add(fill);
s.add(new THREE.HemisphereLight('#ffffff','#d8d2c8',.35));
const gr=new THREE.Mesh(new THREE.PlaneGeometry(14,14).rotateX(-Math.PI/2),new THREE.ShadowMaterial({opacity:.1}));gr.position.y=-.035;gr.receiveShadow=true;s.add(gr);return s}
export function renderer(canvas,scene,cam){const r=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});r.setClearColor(0,0);
r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1;r.shadowMap.enabled=true;r.shadowMap.type=THREE.VSMShadowMap;
const pm=new THREE.PMREMGenerator(r);scene.environment=pm.fromEquirectangular(hdr()).texture;pm.dispose();r.draw=()=>r.render(scene,cam);return r}
/* resizing a canvas wipes it, so only resize when the size really changed, and draw again straight away (no blank frame) */
export function fit(r,cam,el){const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;const pr=Math.min(devicePixelRatio,1.5),c=r.domElement;
if(c.width===Math.floor(w*pr)&&c.height===Math.floor(h*pr)&&Math.abs(cam.aspect-w/h)<1e-6)return;r.setPixelRatio(pr);r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
/* pull the camera back on narrow screens so the whole plate stays in frame */
const u=cam.userData;u.k=Math.max(1,(u.minAspect||0)/cam.aspect);if(u.base){cam.position.copy(u.base).multiplyScalar(u.k);cam.lookAt(u.target)}if(r.draw)r.draw()}
