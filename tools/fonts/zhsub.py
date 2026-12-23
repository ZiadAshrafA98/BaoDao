"""One small Zhi Mang Xing font holding only the Chinese characters the site uses.
The full font comes as ~90 files and a page pulled in 13 of them (about 800 KB) for some two dozen characters.
Run after adding a dish or any Chinese text: python tools/fonts/zhsub.py   (needs fonttools and brotli)
`npm run build` stops with a message if a character is missing from it."""
import re, glob, io, os
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options
from fontTools.merge import Merger
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
text = open('index.html', encoding='utf-8').read() + ''.join(open(f, encoding='utf-8').read() for f in glob.glob('src/*.js'))
need = set(re.findall(r'[\u3400-\u9fff]', text)); left = set(need); parts = []
for f in sorted(glob.glob('node_modules/@fontsource/zhi-mang-xing/files/*-400-normal.woff2')):
    t = TTFont(f); have = {c for c in left if ord(c) in t.getBestCmap()}
    if not have: continue
    o = Options(); o.layout_features = []; o.hinting = False; o.notdef_outline = True
    s = Subsetter(o); s.populate(unicodes=[ord(c) for c in have]); s.subset(t); t.flavor = None
    p = f'_zh{len(parts)}.ttf'; t.save(p); parts.append(p); left -= have
assert not left, 'not in the font: ' + ''.join(left)
m = Merger().merge(parts); m.flavor = 'woff2'; m.save('src/fonts/zh.woff2')
for p in parts: os.remove(p)
chars = ''.join(sorted(need))
open('src/fonts/zh.css', 'w', encoding='utf-8').write('/* made by tools/fonts/zhsub.py; holds: ' + chars + ' */\n@font-face{font-family:"Zhi Mang Xing";font-weight:400;font-display:swap;src:url(./zh.woff2) format("woff2");unicode-range:' + ','.join('U+%X' % ord(c) for c in chars) + '}\n')
print(len(need), 'characters,', os.path.getsize('src/fonts/zh.woff2'), 'bytes')
