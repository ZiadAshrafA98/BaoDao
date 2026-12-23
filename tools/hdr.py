"""Packs the studio lighting picture into src/hdri.js: python tools/hdr.py env.f32   (512x256 RGBA float32, row 0 first; needs numpy)
One byte per colour on a log scale: 0 is none, 1-225 light from .004 to 4000, 226-255 the slight negatives from .01 to 14.
Each channel is stored as the difference from its left and upper neighbours, then zlib. Unpacked by hdr() in src/kit3d.js."""
import sys, zlib, base64, numpy as np
a = np.fromfile(sys.argv[1], np.float32).reshape(256, 512, 4)[..., :3]
c = np.zeros(a.shape, np.uint8)
def put(m, v, lo, hi, first, n): c[m] = (first + np.round(np.log2(np.clip(v[m], lo, hi) / lo) / np.log2(hi / lo) * (n - 1))).astype(np.uint8)
put(a > .003, a, .004, 4000, 1, 225); put(a < -.007, -a, .01, 14, 226, 30)
p = c.astype(np.int16); p[..., 0] -= p[..., 1]; p[..., 2] -= p[..., 1]; p %= 256
out = b''
for k in range(3):
    q = p[..., k]; l = np.pad(q, ((0, 0), (1, 0)))[:, :-1]; u = np.pad(q, ((1, 0), (0, 0)))[:-1]
    out += ((q - (l + u) // 2) % 256).astype(np.uint8).tobytes()
z = zlib.compress(out, 9); open('src/hdri.js', 'w').write("export default '" + base64.b64encode(z).decode() + "'\n"); print(len(z), 'bytes')
