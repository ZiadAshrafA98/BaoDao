import {defineConfig} from 'vite';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
/* the live address, for tags that must be absolute (link previews, Google) */
const SITE='https://ziadashrafa98.github.io/BaoDao/';
/* this build's id: written into every page (<meta name="build">) and into version.json, so an old copy can tell it is old */
const BUILD=(process.env.GITHUB_SHA||'').slice(0,10)||Date.now().toString(36);
/* reads the dishes straight out of src/main.js, so the search data never drifts from the menu */
function dishes(){
  const src=readFileSync(new URL('./src/main.js',import.meta.url),'utf8'),out=[];
  const re=/\{id:'([^']+)',en:'([^']+)',zh:'([^']+)',price:(\d+)[\s\S]*?desc:'((?:[^'\\]|\\.)*)'/g;let m;
  while((m=re.exec(src)))out.push({id:m[1],en:m[2],zh:m[3],price:+m[4],desc:m[5].replace(/\\'/g,"'"),slug:slug(m[2])});
  return out;
}
/* a dish's link name, e.g. Kung Pao Chicken -> kung-pao-chicken. src/main.js makes the same names. */
const slug=en=>en.replace(/,.*$/,'').replace(/^Bao Dao /,'').toLowerCase().replace(/&/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
/* sets the content of a <meta> (by name or property) or the href of a <link rel> */
const meta=(html,key,val)=>html.replace(new RegExp('(<meta (?:name|property)="'+key+'" content=")[^"]*'),'$1'+esc(val));
/* search engines and link previews: structured menu data plus a plain-text menu for readers without JavaScript */
function seo(){let out='dist';return{name:'bao-seo',
/* the site's Chinese font holds only the characters in use (tools/fonts/zhsub.py): a new one must be added to it first */
buildStart(){const r=p=>readFileSync(new URL(p,import.meta.url),'utf8'),has=r('./src/fonts/zh.css'),
  miss=[...new Set((r('./index.html')+r('./src/main.js')).match(/[\u3400-\u9fff]/g)||[])].filter(c=>!has.includes(c));
  if(miss.length)this.error('Chinese characters missing from src/fonts/zh.woff2: '+miss.join('')+'. Run: python tools/fonts/zhsub.py')},
configResolved(c){out=resolve(c.root,c.build.outDir)},
transformIndexHtml(html,ctx){
  const d=dishes();
  const ld={'@context':'https://schema.org','@type':'Restaurant',name:'Bao Dao 饱到',url:SITE,image:SITE+'og.jpg',logo:SITE+'logo.png',
    servesCuisine:'Chinese',priceRange:'EGP '+Math.min(...d.map(x=>x.price))+'–'+Math.max(...d.map(x=>x.price)),currenciesAccepted:'EGP',address:{'@type':'PostalAddress',addressCountry:'EG'},areaServed:{'@type':'City',name:'Alexandria',alternateName:'الإسكندرية',containedInPlace:{'@type':'Country',name:'Egypt'}},
    sameAs:['https://www.instagram.com/baodao.eg/'],acceptsReservations:false,
    hasMenu:{'@type':'Menu',name:'Bao Dao menu',url:SITE+'#menu',hasMenuSection:{'@type':'MenuSection',name:'Plates',
      hasMenuItem:d.map(x=>({'@type':'MenuItem',name:x.en,alternateName:x.zh,description:x.desc,url:SITE+'dish/'+x.slug+'/',image:SITE+'photos/'+x.id+'.jpg',
        offers:{'@type':'Offer',price:x.price,priceCurrency:'EGP'}}))}}};
  const ns='<noscript><section class="wrap"><h2>The menu</h2><ul>'+d.map(x=>`<li><a href="dish/${x.slug}/"><b>${esc(x.en)}</b></a> ${esc(x.zh)}: ${esc(x.desc)} EGP ${x.price}</li>`).join('')+'</ul></section></noscript>';
  /* dev server: a dish link falls back to this page, so point relative files at the root as the built dish pages do */
  if(ctx&&ctx.server&&/\/dish\//.test(ctx.originalUrl||''))html=html.replace('<head>','<head>\n<base href="/">');
  if(!(ctx&&ctx.server))html=html.replace('<meta charset="utf-8">','<meta charset="utf-8">\n<meta name="build" content="'+BUILD+'">');
  return html.replace('</head>',`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script>\n</head>`)
    .replace('<section class="menu wrap" id="menu">',ns+'\n<section class="menu wrap" id="menu">');
},
/* after the build: one page per dish at dish/<slug>/, a copy of the home page with that dish's title, description and preview image.
   GitHub Pages has no rewrites, so these real files are what make dish links work on refresh and look right when shared. */
closeBundle(){
  const home=readFileSync(resolve(out,'index.html'),'utf8'),d=dishes();
  for(const x of d){
    const url=SITE+'dish/'+x.slug+'/',title=`${x.en} ${x.zh} · EGP ${x.price} | Bao Dao Alexandria`,desc=x.desc,img=SITE+'og/'+x.id+'.jpg';
    let h=home.replace('<head>','<head>\n<base href="../../">').replace(/<title>[^<]*<\/title>/,`<title>${esc(title)}</title>`)
      .replace(/(<link rel="canonical" href=")[^"]*/,'$1'+url);
    h=meta(h,'description',desc+' Delivered across Alexandria by Bao Dao 饱到.');
    for(const k of ['og:url'])h=meta(h,k,url);
    for(const k of ['og:title','twitter:title'])h=meta(h,k,title);
    for(const k of ['og:description','twitter:description'])h=meta(h,k,desc);
    for(const k of ['og:image','twitter:image'])h=meta(h,k,img);
    h=meta(h,'og:image:alt',x.en+' from Bao Dao');
    mkdirSync(resolve(out,'dish',x.slug),{recursive:true});writeFileSync(resolve(out,'dish',x.slug,'index.html'),h);
  }
  writeFileSync(resolve(out,'version.json'),JSON.stringify({build:BUILD})+'\n');
  writeFileSync(resolve(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    [SITE,...d.map(x=>SITE+'dish/'+x.slug+'/')].map(u=>`<url><loc>${u}</loc></url>`).join('\n')+'\n</urlset>\n');
}}}
/* relative asset paths, so the built site works at any address (GitHub Pages serves it under /BaoDao/) */
export default defineConfig({base:'./',plugins:[seo()]});
