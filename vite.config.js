import {defineConfig} from 'vite';
import {readFileSync} from 'node:fs';
/* the live address, for tags that must be absolute (link previews, Google) */
const SITE='https://ziadashrafa98.github.io/BaoDao/';
/* reads the dishes straight out of src/main.js, so the search data never drifts from the menu */
function dishes(){
  const src=readFileSync(new URL('./src/main.js',import.meta.url),'utf8'),out=[];
  const re=/\{id:'([^']+)',en:'([^']+)',zh:'([^']+)',price:(\d+)[\s\S]*?desc:'((?:[^'\\]|\\.)*)'/g;let m;
  while((m=re.exec(src)))out.push({id:m[1],en:m[2],zh:m[3],price:+m[4],desc:m[5].replace(/\\'/g,"'")});
  return out;
}
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
/* search engines and link previews: structured menu data plus a plain-text menu for readers without JavaScript */
function seo(){return{name:'bao-seo',transformIndexHtml(html){
  const d=dishes();
  const ld={'@context':'https://schema.org','@type':'Restaurant',name:'Bao Dao 饱到',url:SITE,image:SITE+'og.jpg',logo:SITE+'logo.png',
    servesCuisine:'Chinese',priceRange:'EGP '+Math.min(...d.map(x=>x.price))+'–'+Math.max(...d.map(x=>x.price)),currenciesAccepted:'EGP',address:{'@type':'PostalAddress',addressCountry:'EG'},
    sameAs:['https://www.instagram.com/baodao.eg/'],acceptsReservations:false,
    hasMenu:{'@type':'Menu',name:'Bao Dao menu',url:SITE+'#menu',hasMenuSection:{'@type':'MenuSection',name:'Plates',
      hasMenuItem:d.map(x=>({'@type':'MenuItem',name:x.en,alternateName:x.zh,description:x.desc,image:SITE+'photos/'+x.id+'.jpg',
        offers:{'@type':'Offer',price:x.price,priceCurrency:'EGP'}}))}}};
  const ns='<noscript><section class="wrap"><h2>The menu</h2><ul>'+d.map(x=>`<li><b>${esc(x.en)}</b> ${esc(x.zh)}: ${esc(x.desc)} EGP ${x.price}</li>`).join('')+'</ul></section></noscript>';
  return html.replace('</head>',`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script>\n</head>`)
    .replace('<section class="menu wrap" id="menu">',ns+'\n<section class="menu wrap" id="menu">');
}}}
/* relative asset paths, so the built site works at any address (GitHub Pages serves it under /BaoDao/) */
export default defineConfig({base:'./',plugins:[seo()]});
