# Flat isometric paper-bag drawings: how-it-works step 1 (animated with SMIL, one clock) and the empty order.
# python tools/ill/bagill.py step1|empty  prints the SVG.
import math, sys
CX, CY = 100.0, 120.0
W, D = 16.0, 10.0                # half width (x) and half depth (y)
HB, H = 44.0, 62.0               # body height, open bag height (the sleeve above HB folds and rolls)
ZF, R0, RF = 50.0, 1.2, 3.4      # closed: top of the pinched walls, ridge half depth, final roll radius
AMP = 1.7                        # deckled edge depth
K_FRONT, K_SIDE, K_IN, K_CREASE = '#dcc09a', '#c9a77c', '#9f7d55', '#b38f63'
K_SHO = '#e2c8a2'                # the front wall's sloping top catches more light once it leans in
DUR = '6s'

def P(x, y, z): return (CX + (x - y) * .866, CY + (x + y) * .5 - z)
def pts(l): return ' '.join('%.1f,%.1f' % p for p in l)

# ---- states: yt = half depth of the top edge, zt = its height, r = roll radius
def state(k):
    return {'open': (D, H, .01), 'pinched': (R0, H, .8)}.get(k, k)

def front_sleeve(st):
    yt, zt, _ = st; n = 9; top = []
    for i in range(n + 1):
        x = -W + 2 * W * i / n
        top.append(P(x, yt, zt - (AMP if i % 2 else 0)))
    return top + [P(W, D, HB), P(-W, D, HB)]
def side_sleeve(st):
    yt, zt, _ = st; n = 5; top = []
    for i in range(n + 1):
        y = yt - 2 * yt * i / n
        top.append(P(W, y, zt - (AMP if i % 2 else 0)))
    return top + [P(W, -D, HB), P(W, D, HB)]
def opening(st):
    # the opening, carried down past the front edges so the deckle's dips show the inside, not the page
    yt, zt, _ = st; lo = zt - AMP - .4
    return [P(-W, -yt, zt), P(W, -yt, zt), P(W, -yt, lo), P(W, yt, lo), P(-W, yt, lo), P(-W, yt, zt)]
def zc(st): yt, zt, r = st; return zt + r * .35
def roll_body(st):
    # the tube's outline: half of each end ring, joined (silhouette at -45 / 135 degrees)
    z, r = zc(st), st[2]; out = []
    for i in range(13):
        t = math.radians(-45 + 180 * i / 12); out.append(P(W + .6, r * math.cos(t), z + r * math.sin(t)))
    for i in range(13):
        t = math.radians(135 + 180 * i / 12); out.append(P(-W - .6, r * math.cos(t), z + r * math.sin(t)))
    return out
def roll_end(st, f=1):
    z, r = zc(st), st[2] * f
    return [P(W + .6, r * math.cos(t), z + r * math.sin(t)) for t in [i * math.pi / 12 for i in range(24)]]
def roll_hi(st):
    z, r = zc(st), st[2]
    a, b = P(-W - .6, 0, z + r * .62), P(W + .6, 0, z + r * .62)
    return 'M%.1f %.1fL%.1f %.1f' % (a + b)
def creases(st):
    # on the side: the centre fold while open; two folds meeting at the top once the side tucks in
    yt, zt, _ = st; f = (D - yt) / (D - R0)
    a = P(W, D * .55 * f, HB + (zt - HB) * .4 * f); b = P(W, -D * .55 * f, HB + (zt - HB) * .4 * f); c = P(W, 0, zt - 1)
    return 'M%.1f %.1fL%.1f %.1fM%.1f %.1fL%.1f %.1f' % (a + c + b + c)

# the timeline: key times and the bag's state at each
T = [0, .38, .48, .53, .58, .63, .67, .965, .97, 1]
def rolled(f): return (R0, H - (H - ZF) * f, .8 + (RF - .8) * f)
S = ['open', 'open', 'pinched', rolled(.3), rolled(.6), rolled(.86), rolled(1), rolled(1), 'open', 'open']
SPL = ['0 0 1 1', '.45 0 .55 1', '.3 0 .7 1', '0 0 1 1', '0 0 1 1', '0 .3 .4 1', '0 0 1 1', '0 0 1 1', '0 0 1 1']
KT = ';'.join('%g' % t for t in T); KS = ';'.join(SPL)
def anim(attr, fn):
    vals = ';'.join(fn(state(s)) for s in S)
    return '<animate attributeName="%s" dur="%s" repeatCount="indefinite" keyTimes="%s" calcMode="spline" keySplines="%s" values="%s"/>' % (attr, DUR, KT, KS, vals)
def apoly(fn, fill, extra=''):
    return '<polygon points="%s" fill="%s"%s>%s</polygon>' % (pts(fn(state('open'))), fill, extra, anim('points', lambda st: pts(fn(st))))
def ani(attr, kt, vals, spl=None):
    s = '<animate attributeName="%s" dur="%s" repeatCount="indefinite" keyTimes="%s" values="%s"' % (attr, DUR, kt, vals)
    return s + (' calcMode="spline" keySplines="%s"/>' % spl if spl else '/>')
def atr(kind, kt, vals, spl=None, add=False):
    s = '<animateTransform attributeName="transform" type="%s" dur="%s" repeatCount="indefinite" keyTimes="%s" values="%s"' % (kind, DUR, kt, vals)
    if add: s += ' additive="sum"'
    return s + (' calcMode="spline" keySplines="%s"/>' % spl if spl else '/>')

def bowl(z):
    """a covered takeaway bowl: white, with a domed lid and a red band"""
    r0, r1, h = 7.0, 9.0, 7.0
    def E(r, zz): x, y = P(0, 0, zz); return x, y, r * 1.2247, r * .7071
    bx, by, brx, bry = E(r0, z); tx, ty, trx, tryy = E(r1, z + h)
    g = '<path d="M%.1f %.1fL%.1f %.1fA%.1f %.1f 0 0 0 %.1f %.1fL%.1f %.1fA%.1f %.1f 0 0 1 %.1f %.1fz" fill="#fcfbf9"/>' % (
        tx - trx, ty, bx - brx, by, brx, bry, bx + brx, by, tx + trx, ty, trx, tryy, tx - trx, ty)
    g += '<path d="M%.1f %.1fA%.1f %.1f 0 0 0 %.1f %.1fL%.1f %.1fA%.1f %.1f 0 0 1 %.1f %.1fz" fill="#e9e1dc"/>' % (
        bx + brx * .2, by + bry * .98, brx, bry, bx + brx, by, tx + trx, ty, trx, tryy, tx + trx * .25, ty + tryy * .97)
    g += '<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="#efe9e5"/>' % (tx, ty, trx + 1, tryy + .8)
    g += '<path d="M%.1f %.1fA%.1f %.1f 0 0 1 %.1f %.1fA%.1f %.1f 0 0 1 %.1f %.1fz" fill="#f7f3f0"/>' % (
        tx - trx * .86, ty - 1, trx * .86, 7.5, tx + trx * .86, ty - 1, trx * .86, tryy * .8, tx - trx * .86, ty - 1)
    g += '<path d="M%.1f %.1fA%.1f %.1f 0 0 0 %.1f %.1f" fill="none" stroke="#d0101e" stroke-width="2.2"/>' % (
        tx - trx - .6, ty + .6, trx + 1, tryy + .8, tx + trx + .6, ty + .6)
    g += '<ellipse cx="%.1f" cy="%.1f" rx="2.6" ry="1.3" fill="#fff"/>' % (tx - 3, ty - 4.5)
    return g

def body_static():
    s = '<polygon points="%s" fill="%s"/>' % (pts([P(-W, D, HB + .5), P(W, D, HB + .5), P(W, D, 0), P(-W, D, 0)]), K_FRONT)
    s += '<polygon points="%s" fill="%s"/>' % (pts([P(W, D, HB + .5), P(W, -D, HB + .5), P(W, -D, 0), P(W, D, 0)]), K_SIDE)
    ln = lambda a, b: '<path d="M%.1f %.1fL%.1f %.1f" stroke="%s" stroke-width="1.1" stroke-opacity=".9" stroke-linecap="round" fill="none"/>' % (a + b + (K_CREASE,))
    s += ln(P(W, 0, 11), P(W, 0, HB)) + ln(P(W, D, 0), P(W, 0, 11)) + ln(P(W, -D, 0), P(W, 0, 11))
    return s

def seal_g():
    # the red Bao Dao sticker pressed over the middle of the roll, facing out, only slightly foreshortened
    st = state(rolled(1)); x, y = P(0, RF * .7, zc(st) - 1.5)
    g = '<g transform="translate(%.1f %.1f)"><g>' % (x, y)
    g += atr('scale', '0;.68;.74;.78;.965;.97;1', '0;0;1.15;1;1;0;0', '0 0 1 1;.22 1 .36 1;.4 0 .6 1;0 0 1 1;0 0 1 1;0 0 1 1')
    g += '<ellipse rx="5.8" ry="5.3" fill="#d0101e"/><ellipse rx="3.9" ry="3.5" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.1"/></g></g>'
    return g

def step1():
    out = ['<svg class="ill bagill" viewBox="20 22 160 120" aria-hidden="true">']
    out.append('<ellipse cx="%.1f" cy="%.1f" rx="36" ry="18" fill="#1d1d1f" fill-opacity=".09"/>' % (CX, CY + 1))
    # the whole bag fades in, dips when the bowl lands (scaled from its foot), fades out to start again
    fx, fy = P(0, 0, 0)
    out.append('<g>' + ani('opacity', '0;.05;.9;.95;1', '0;1;1;0;0'))
    out.append('<g transform="translate(%.1f %.1f)"><g>' % (fx, fy) + atr('scale', '0;.3;.33;.4;1', '1 1;1 1;1.02 .97;1 1;1 1', '0 0 1 1;.3 0 .7 1;.22 1 .36 1;0 0 1 1') + '<g transform="translate(%.1f %.1f)">' % (-fx, -fy))
    out.append(apoly(opening, K_IN))
    # the bowl drops in from above; inside, the walls hide it
    out.append('<g opacity="0">' + ani('opacity', '0;.06;.13;1', '0;0;1;1') + '<g>' +
               atr('translate', '0;.06;.13;.3;1', '0 -10;0 -10;0 -4;0 74;0 74', '0 0 1 1;0 0 .58 1;.55 0 .85 .35;0 0 1 1') + bowl(H + 14) + '</g></g>')
    out.append(body_static())
    out.append(apoly(front_sleeve, K_FRONT, '') .replace('</polygon>', ani('fill', '0;.38;.48;1', '%s;%s;%s;%s' % (K_FRONT, K_FRONT, K_SHO, K_SHO)) + '</polygon>', 1))
    out.append(apoly(side_sleeve, K_SIDE))
    out.append('<path d="%s" stroke="%s" stroke-width="1.1" stroke-linecap="round" fill="none">%s</path>' % (creases(state('open')), K_CREASE, anim('d', creases)))
    # the roll: appears as the walls meet, then grows as it rolls down
    out.append('<g opacity="0">' + ani('opacity', '0;.46;.5;.965;.97;1', '0;0;1;1;0;0'))
    out.append(apoly(roll_body, '#d6b88f'))
    out.append('<path d="%s" stroke="#ead4b2" stroke-width="1.2" stroke-linecap="round" fill="none">%s</path>' % (roll_hi(state('open')), anim('d', roll_hi)))
    out.append(apoly(roll_end, '#bf9c70'))
    out.append(apoly(lambda st: roll_end(st, .5), 'none', ' stroke="#a88456" stroke-width=".9"'))
    out.append('</g>')
    out.append(seal_g())
    out.append('</g></g></g></g></svg>')
    return ''.join(out)

def empty():
    """empty order: the open paper bag on its own, rocking gently on its foot as if waiting"""
    st = state('open'); fx, fy = P(0, 0, 0)
    out = ['<svg class="ebag" viewBox="58 30 84 112" aria-hidden="true">']
    out.append('<ellipse cx="%.1f" cy="%.1f" rx="36" ry="18" fill="#1d1d1f" fill-opacity=".09"/>' % (CX, CY + 1))
    out.append('<g class="erock">')
    out.append('<polygon points="%s" fill="%s"/>' % (pts(opening(st)), K_IN))
    out.append(body_static())
    out.append('<polygon points="%s" fill="%s"/>' % (pts(front_sleeve(st)), K_FRONT))
    out.append('<polygon points="%s" fill="%s"/>' % (pts(side_sleeve(st)), K_SIDE))
    out.append('<path d="%s" stroke="%s" stroke-width="1.1" stroke-linecap="round" fill="none"/>' % (creases(st), K_CREASE))
    out.append('</g></svg>')
    return ''.join(out)

if __name__ == '__main__':
    print({'step1': step1, 'empty': empty}[sys.argv[1]]())
