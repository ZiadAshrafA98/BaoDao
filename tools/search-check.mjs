/* The search's test list: how people really type, and what each search must show.
   Run with `node tools/search-check.mjs` after any change to the word list in src/search.js. Nothing here ships.
   Each case: [what is typed, expected]. Expected is either the exact dishes in order ('=a b c'), the dishes that must be
   shown in any order ('a b'), the first ones in order ('^a b'), or rules: '-x' must not be shown, '~a b' closest matches, '0' nothing shown. */
import {readFileSync} from 'node:fs';
import {find} from '../src/search.js';

const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const D = new Function('RICE', 'return ' + src.match(/const D = (\[[\s\S]*?\}\]);/)[1])([{k: 'rice'}, {k: 'noodles', fee: 20}]);
const ALL = 'yuxiang sweetsour kungpao lomein hotcracker beijing dumplings';

const CASES = [
  // dishes by name, and half names
  ['kung pao', '=kungpao'], ['beijing', '=beijing'], ['lo mein', '=lomein'], ['hotcracker', '=hotcracker'], ['yuxiang', '=yuxiang'],
  ['sweet and sour', 'sweetsour yuxiang'], ['dumplings', '=dumplings'], ['gyoza', '=dumplings'], ['potstickers', '=dumplings'],
  // what's in it
  ['chicken', 'yuxiang sweetsour kungpao lomein hotcracker dumplings -beijing'], ['beef', '=beijing'], ['steak', '=beijing'], ['meat', 'beijing dumplings'],
  ['noodles', 'lomein hotcracker -yuxiang'], ['pasta', 'lomein hotcracker'], ['ramen', 'lomein hotcracker'], ['rice', 'yuxiang sweetsour kungpao beijing -lomein'],
  ['something with beef', '=beijing'], ['chicken noodles', 'lomein hotcracker -yuxiang'], ['with pineapple', '=sweetsour'], ['mushrooms', '=yuxiang'],
  ['no mushrooms', '-yuxiang sweetsour'], ['without onions', '-beijing -sweetsour yuxiang dumplings'], ['garlic', 'yuxiang -sweetsour'],
  // spice
  ['spicy', '=hotcracker yuxiang kungpao'], ['something hot', 'hotcracker yuxiang kungpao -lomein'], ['extra spicy', '=hotcracker'], ['the spiciest', '=hotcracker'],
  ['very hot', '=hotcracker'], ['a bit spicy', 'yuxiang kungpao beijing -hotcracker -lomein'], ['medium spice', 'yuxiang kungpao beijing -hotcracker'],
  ['not spicy', 'sweetsour lomein beijing dumplings -hotcracker -kungpao'], ['not too spicy', 'sweetsour lomein beijing dumplings -yuxiang'],
  ['mild', 'sweetsour lomein -hotcracker'], ['no spice please', '-hotcracker -yuxiang -kungpao'], ['spicy chicken', 'yuxiang kungpao hotcracker -sweetsour'],
  ['spicy noodles', '=hotcracker'], ['spicy beef', '~beijing'], ['spicy but no peanuts', 'hotcracker yuxiang -kungpao'],
  // taste and texture
  ['sweet', 'sweetsour yuxiang hotcracker beijing -lomein'], ['crispy', 'sweetsour hotcracker beijing dumplings -lomein'], ['crunchy', 'sweetsour'],
  ['something sour', 'yuxiang sweetsour beijing -lomein'], ['tangy', 'beijing'],
  // allergies
  ['no peanuts', '-kungpao yuxiang'], ['nut free', '-kungpao'], ["i'm allergic to peanuts", '-kungpao'], ["i can't eat egg", '-sweetsour -lomein -hotcracker -beijing yuxiang kungpao dumplings'],
  ['no sesame', '-sweetsour -beijing'], ['egg free and no sesame', '-sweetsour -beijing -lomein yuxiang'], ['gluten free', '0'], ['celiac', '0'],
  ['soy free', '0'], ['chicken without peanuts', 'yuxiang sweetsour -kungpao'],
  // price
  ['cheap', 'kungpao lomein dumplings -beijing'], ['cheapest', '=kungpao dumplings lomein sweetsour hotcracker yuxiang beijing'], ['under 200', 'kungpao lomein dumplings -sweetsour'],
  ['under 250', 'kungpao lomein dumplings sweetsour -hotcracker'], ['less than 200 egp', 'kungpao lomein dumplings -sweetsour'], ['200 or less', 'kungpao lomein dumplings'],
  ['budget 300', 'hotcracker -yuxiang -beijing'], ['around 200', 'sweetsour kungpao lomein dumplings -hotcracker'], ['under 250, not spicy', 'sweetsour lomein dumplings -kungpao -hotcracker'],
  ['spicy under 200', '=kungpao'], ['under 100', '0'],
  // mood and need
  ["i'm really hungry", 'beijing sweetsour hotcracker -lomein'], ['something filling', 'beijing'], ['starving', 'beijing'], ['something light', 'lomein dumplings -beijing'],
  ['healthy', 'lomein dumplings'], ['low calorie', 'lomein dumplings'], ['high protein', 'yuxiang kungpao beijing -dumplings'], ['for the gym', 'yuxiang kungpao'],
  ['for my kids', 'sweetsour lomein dumplings -kungpao -hotcracker'], ['something for children', 'sweetsour lomein dumplings'],
  ['something to share', '=dumplings'], ['a snack', '=dumplings'], ['starter', '=dumplings'], ['vegetarian', '0'], ['vegan', '0'],
  // popularity
  ['what do you recommend', '=yuxiang sweetsour'], ['best seller', 'yuxiang sweetsour'], ["chef's pick", 'yuxiang sweetsour'], ['most popular', 'yuxiang sweetsour'],
  ['your favourite', 'yuxiang sweetsour'], ["what's new", '=dumplings'], ['something good', '?'],
  // like this, but
  ['something like kung pao', '^yuxiang hotcracker'], ['similar to beijing beef', '-beijing sweetsour'], ['like kung pao but not spicy', '-kungpao -hotcracker -yuxiang'],
  ['instead of lo mein', '-lomein hotcracker'],
  // several things at once, and ones nothing has
  ['spicy, crispy, noodles', '=hotcracker'], ['crispy chicken, not spicy', 'sweetsour dumplings -hotcracker'], ['beef noodles', '~beijing lomein hotcracker'],
  ['spicy dumplings', '~dumplings hotcracker yuxiang kungpao'], ['meat or noodles', 'beijing dumplings lomein hotcracker'],
  ['no beef', '-beijing yuxiang'], ['no noodles', '-lomein -hotcracker'], ['no chicken', 'beijing -yuxiang'],
  // typos
  ['chiken', 'yuxiang sweetsour'], ['noodels', 'lomein hotcracker'], ['spicey', 'hotcracker'], ['dumplins', 'dumplings'], ['peanutz free', '-kungpao'], ['protien', 'yuxiang beijing'],
  // Arabic
  ['فراخ', 'yuxiang sweetsour -beijing'], ['لحمة', 'beijing dumplings'], ['لحم بقري', '=beijing'], ['نودلز', 'lomein hotcracker'], ['مكرونة', 'lomein hotcracker'],
  ['حاجة حارة', 'hotcracker yuxiang kungpao -lomein'], ['فراخ مش حارة', 'sweetsour lomein dumplings -yuxiang -kungpao'], ['من غير سوداني', '-kungpao yuxiang'],
  ['عندي حساسية من البيض', '-sweetsour -lomein -hotcracker -beijing'], ['اقل من ٢٠٠', 'kungpao lomein dumplings -sweetsour'], ['حاجة مقرمشة', 'sweetsour beijing'],
  ['ارخص حاجة', 'kungpao'], ['جعان جدا', 'beijing'], ['للاطفال', 'sweetsour lomein dumplings -kungpao'], ['ايه الجديد', '=dumplings'], ['رز', 'yuxiang beijing -lomein'],
  ['حاجة خفيفة', 'lomein dumplings -beijing'], ['بدون سمسم', '-sweetsour -beijing'],
  // Franco-Arabic
  ['fera5', 'yuxiang sweetsour'], ['7aga 7arra', 'hotcracker yuxiang kungpao'], ['fera5 mesh 7arra', 'sweetsour lomein dumplings -yuxiang'], ['men gher sodany', '-kungpao'],
  ['la7ma', 'beijing dumplings'], ['ro2z', 'yuxiang beijing'], ['7aga 5afifa', 'lomein dumplings'], ['ana ga3an', 'beijing'],
];

let bad = 0;
for (const [q, want] of CASES) {
  const r = find(D, q), got = r.hits.map(d => d.id), near = r.near.map(d => d.id);
  let ok = true;
  if (want === '?') { ok = r.understood || got.length > 0 }
  else if (want === '0') ok = !got.length && !near.length;
  else if (want[0] === '=') ok = got.join(' ') === want.slice(1);
  else if (want[0] === '^') ok = got.join(' ').startsWith(want.slice(1));
  else if (want[0] === '~') ok = !got.length && want.slice(1).split(' ').every(id => near.includes(id));
  else for (const t of want.split(' ')) ok &&= t[0] === '-' ? !got.includes(t.slice(1)) : got.includes(t);
  if (!ok) { bad++; console.log('✗', JSON.stringify(q).padEnd(32), 'want', want.padEnd(44), 'got', got.join(' ') || '(none)', near.length ? '~' + near.join(' ') : '') }
}
console.log(`\n${CASES.length - bad} of ${CASES.length} pass`);
process.exitCode = bad ? 1 : 0;
