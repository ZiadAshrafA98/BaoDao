# flat isometric paper bag drawings for the how-it-works step 1 and the empty order
import math
CX, CY = 100.0, 120.0
def P(x, y, z, cx=CX, cy=CY):
    return (cx + (x - y) * .866, cy + (x + y) * .5 - z)
def pts(l): return ' '.join('%.1f,%.1f' % p for p in l)
def poly(l, fill, cls='', extra=''):
    c = ' class="%s"' % cls if cls else ''
    return '<polygon%s points="%s" fill="%s"%s/>' % (c, pts(l), fill, extra)
def line(a, b, col, w=1.1, op=1):
    return '<path d="M%.1f %.1fL%.1f %.1f" stroke="%s" stroke-width="%s" stroke-opacity="%s" stroke-linecap="round" fill="none"/>' % (a + b + (col, w, op))
K_FRONT, K_SIDE, K_IN, K_INB, K_CREASE, K_DARK = '#dcc09a', '#c9a77c', '#9f7d55', '#b8966b', '#b38f63', '#a88456'
W, D = 16.0, 10.0   # half sizes along x, y

def zig_face(a0, a1, fixed, axis, z0, z1, n=9, amp=1.7):
    """a front face with a deckled (zigzag) top edge; axis 'x' varies x at y=fixed, 'y' varies y at x=fixed"""
    top = []
    for i in range(n + 1):
        t = a0 + (a1 - a0) * i / n
        z = z1 - (amp if i % 2 else 0)
        top.append(P(t, fixed, z) if axis == 'x' else P(fixed, t, z))
    bot = [P(a1, fixed, z0) if axis == 'x' else P(fixed, a1, z0), P(a0, fixed, z0) if axis == 'x' else P(fixed, a0, z0)]
    return top + bot

def bag_open(H, z0=0.0, sleeve=None):
    """open bag: interior, back inner wall, then the two front faces (left = wide face y=+D, right = gusset x=+W)"""
    s = []
    s.append(poly([P(-W, -D, H), P(W, -D, H), P(W, D, H), P(-W, D, H)], K_IN))
    s.append(poly([P(-W, D, H), P(W, D, H), P(W, -D, H), P(W, -D, H - 2.5), P(W, D, H - 2.5), P(-W, D, H - 2.5)], K_IN))
    # the inside of the back walls, lit, seen through the opening
    s.append(poly([P(-W, -D, H), P(W, -D, H), P(W, -D, H - 9), P(-W, -D, H - 9)], K_INB, extra=' clip-path="url(#%s)"' % sleeve))
    s.append(poly([P(-W, -D, H), P(-W, D, H), P(-W, D, H - 9), P(-W, -D, H - 9)], K_IN, extra=' clip-path="url(#%s)"' % sleeve))
    return s

def fronts(H, zb=0.0, deckle=True):
    s = []
    if deckle:
        s.append(poly(zig_face(-W, W, D, 'x', zb, H), K_FRONT))
        s.append(poly(zig_face(D, -D, W, 'y', zb, H, n=5), K_SIDE))
    else:
        s.append(poly([P(-W, D, H), P(W, D, H), P(W, D, zb), P(-W, D, zb)], K_FRONT))
        s.append(poly([P(W, D, H), P(W, -D, H), P(W, -D, zb), P(W, D, zb)], K_SIDE))
    return s

def gusset(H):
    # the side's fold lines: a centre crease, and the V where the bottom folds in
    s = [line(P(W, 0, 11), P(W, 0, H - 2), K_CREASE, 1.1, .9),
         line(P(W, D, 0), P(W, 0, 11), K_CREASE, 1.1, .9),
         line(P(W, -D, 0), P(W, 0, 11), K_CREASE, 1.1, .9)]
    return s

def seal(x, z, r=7.5, cls='seal', glyph=True):
    # the round red Bao Dao sticker, flat on the wide face (an ellipse in this view)
    cx, cy = P(x, D, z)
    g = '<g class="%s"><ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" transform="rotate(30 %.1f %.1f)" style="transform-box:view-box" fill="#d0101e"/>' % (cls, cx, cy, r * .9, r * 1.05, cx, cy)
    g += '<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" transform="rotate(30 %.1f %.1f)" style="transform-box:view-box" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.1"/></g>' % (cx, cy, r * .62, r * .74, cx, cy)
    return g

def shadow(rx=36, ry=18, cy=None):
    return '<ellipse cx="%.1f" cy="%.1f" rx="%d" ry="%d" fill="#1d1d1f" fill-opacity=".09"/>' % (CX, CY + 1 if cy is None else cy, rx, ry)

def bowl(z):
    """a covered takeaway bowl (round, white, clear domed lid with a red band) at height z, centred in the bag"""
    r0, r1, h = 7.0, 9.0, 7.0
    def E(r, zz): x, y = P(0, 0, zz); return x, y, r * 1.2247, r * .7071
    bx, by, brx, bry = E(r0, z); tx, ty, trx, tryy = E(r1, z + h)
    body = 'M%.1f %.1fL%.1f %.1fA%.1f %.1f 0 0 0 %.1f %.1fL%.1f %.1fA%.1f %.1f 0 0 1 %.1f %.1fz' % (
        tx - trx, ty, bx - brx, by, brx, bry, bx + brx, by, tx + trx, ty, trx, tryy, tx - trx, ty)
    g = '<path d="%s" fill="#fcfbf9"/>' % body
    g += '<path d="M%.1f %.1fA%.1f %.1f 0 0 0 %.1f %.1fL%.1f %.1fA%.1f %.1f 0 0 1 %.1f %.1fz" fill="#e9e1dc"/>' % (
        bx + brx * .2, by + bry * .98, brx, bry, bx + brx, by, tx + trx, ty, trx, tryy, tx + trx * .25, ty + tryy * .97)
    # lid rim and dome
    g += '<ellipse cx="%.1f" cy="%.1f" rx="%.1f" ry="%.1f" fill="#efe9e5"/>' % (tx, ty, trx + 1, tryy + .8)
    g += '<path d="M%.1f %.1fA%.1f %.1f 0 0 1 %.1f %.1fA%.1f %.1f 0 0 1 %.1f %.1fz" fill="#f7f3f0" fill-opacity=".96"/>' % (
        tx - trx * .86, ty - 1, trx * .86, 7.5, tx + trx * .86, ty - 1, trx * .86, tryy * .8, tx - trx * .86, ty - 1)
    g += '<path d="M%.1f %.1fA%.1f %.1f 0 0 0 %.1f %.1f" fill="none" stroke="#d0101e" stroke-width="2.2"/>' % (
        tx - trx - .6, ty + .6, trx + 1, tryy + .8, tx + trx + .6, ty + .6)
    g += '<ellipse cx="%.1f" cy="%.1f" rx="3" ry="1.4" fill="#fff" transform="rotate(-20 %.1f %.1f)"/>' % (tx - 3, ty - 4.5, tx - 3, ty - 4.5)
    return g

def step1():
    """how-it-works 1: a covered bowl drops into an open paper bag, the top folds down and rolls, the sticker seals it"""
    HB, S = 44.0, 14.0           # body height, and the sleeve that folds away
    H = HB + S
    clip_bag = 'cb1'
    out = ['<svg class="ill bagill" viewBox="0 0 200 150" aria-hidden="true"><defs>']
    # what is above the body's top edge (the sleeve slides down behind this edge as the top folds)
    a, b, c = P(-W, D, HB - 1), P(W, D, HB - 1), P(W, -D, HB - 1)
    out.append('<clipPath id="cs1"><polygon points="%s"/></clipPath>' % pts([(a[0], 0), a, b, c, (c[0], 0)]))
    out.append('<clipPath id="%s"><polygon points="%s"/></clipPath>' % (clip_bag, pts([P(-W, -D, H), P(W, -D, H), P(W, D, H), P(-W, D, H)])))
    out.append('</defs>')
    out.append(shadow())
    out.append('<g class="b1">')
    # the sleeve: opening, inside walls and the deckled upper band of the front faces
    out.append('<g clip-path="url(#cs1)"><g class="slv">')
    out += bag_open(H, sleeve=clip_bag)
    out.append('<g class="bowl">' + bowl(H + 14) + '</g>')
    out.append(poly(zig_face(-W, W, D, 'x', HB - 1, H), K_FRONT))
    out.append(poly(zig_face(D, -D, W, 'y', HB - 1, H, n=5), K_SIDE))
    out.append(line(P(W, 0, HB), P(W, 0, H - 2), K_CREASE, 1.1, .9))
    out.append('</g></g>')
    # the body
    out.append(poly([P(-W, D, HB), P(W, D, HB), P(W, D, 0), P(-W, D, 0)], K_FRONT))
    out.append(poly([P(W, D, HB), P(W, -D, HB), P(W, -D, 0), P(W, D, 0)], K_SIDE))
    out += gusset(HB + 1)
    # the closed top: the walls lean in to a ridge (the sides tuck in), and the ridge is rolled over into a tube
    SH, r0, R = 8.0, 1.2, 3.3
    roll = '<g class="roll">'
    roll += poly([P(-W, D, HB), P(W, D, HB), P(W, r0, HB + SH), P(-W, r0, HB + SH)], '#e4cba6')
    roll += poly([P(W, D, HB), P(W, -D, HB), P(W, -r0, HB + SH), P(W, r0, HB + SH)], K_SIDE)
    roll += line(P(W, D * .5, HB + SH * .5), P(W, 0, HB + SH), K_CREASE, 1, .8) + line(P(W, -D * .5, HB + SH * .5), P(W, 0, HB + SH), K_CREASE, 1, .8)
    zc = HB + SH + R * .55
    def ring(x, r):
        return [P(x, r * math.cos(t), zc + r * math.sin(t)) for t in [i * math.pi / 24 for i in range(48)]]
    def hull(ps):
        ps = sorted(set(ps)); 
        def cr(o, a, b): return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
        lo, up = [], []
        for p in ps:
            while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
            lo.append(p)
        for p in reversed(ps):
            while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
            up.append(p)
        return lo[:-1] + up[:-1]
    roll += '<polygon points="%s" fill="#d6b88f"/>' % pts(hull(ring(-W - .6, R) + ring(W + .6, R)))
    roll += line(P(-W - .6, 0, zc + R * .62), P(W + .6, 0, zc + R * .62), '#ead4b2', 1.2, .9)
    roll += '<polygon points="%s" fill="#bf9c70"/>' % pts(ring(W + .6, R))
    roll += '<polygon points="%s" fill="none" stroke="#a88456" stroke-width=".9"/>' % pts(ring(W + .6, R * .5))
    roll += '</g>'
    out.append(roll)
    out.append(seal(-1, HB - 9, 7.5))
    out.append('</g></svg>')
    return ''.join(out)

def empty():
    """empty order: the same open paper bag, nothing in it, the red sticker hovering above, waiting"""
    H = 56.0
    out = ['<svg class="ebag" viewBox="0 0 200 150" aria-hidden="true"><defs><clipPath id="ce1"><polygon points="%s"/></clipPath></defs>' % pts([P(-W, -D, H), P(W, -D, H), P(W, D, H), P(-W, D, H)])]
    out.append(shadow())
    out += bag_open(H, sleeve='ce1')
    out += fronts(H)
    out += gusset(H)
    sx, sy = P(0, 0, H + 30)
    out.append('<g class="eseal"><circle cx="%.1f" cy="%.1f" r="12" fill="#d0101e"/><circle cx="%.1f" cy="%.1f" r="8.2" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.3"/></g>' % (sx, sy, sx, sy))
    out.append('</svg>')
    return ''.join(out)

if __name__ == '__main__':
    import sys
    a=step1().replace('class="ill bagill"', 'class="ill bagill" style="width:240px"')
    css='<style>svg{overflow:visible}.o .roll,.o .seal{display:none}.c .bowl{display:none}.c .slv{transform:translateY(15px)}</style>'
    open(sys.argv[1], 'w').write('<html><body style="background:#f0ebe8;margin:0;display:flex;flex-wrap:wrap;gap:10px;padding:10px">'+css +
        '<div class="o">'+a.replace('cs1','cs1a').replace('cb1','cb1a')+'</div><div class="c">'+a.replace('cs1','cs1b').replace('cb1','cb1b')+'</div>' +
        '<div style="background:#fcfbf9">' + empty().replace('class="ebag"', 'class="ebag" style="width:240px"') + '</div></body></html>')
