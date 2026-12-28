"""Where the sea meets things: a map of the distance from every point of the water to the nearest wall standing in it, so the
sea shader can draw the line of foam that laps against the plate, the mooring posts, the wreck and the sherds.
  bl/bin/python foam.py       -> assets/h/foam.ktx2 (R: 0 at the waterline of an object, 1 at REACH metres and beyond)
The map covers SIZE metres square centred on CENTRE (game x, z); src/art.js SEA_FRAG must use the same numbers."""
import sys, os, json, struct; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from paths import SHIP, TMP

SEA = -.62; SIZE = 80.; CENTRE = (0., -20.); PX = 1024; REACH = 1.8; STEPS = 44


def load(name):
    b = open(os.path.join(SHIP, name + '.kmesh'), 'rb').read(); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); base = 8 + n; out = []
    for m in h['meshes']:
        P = np.frombuffer(b, np.float32, m['v'] * 3, base + m['pos']).reshape(-1, 3); I = np.frombuffer(b, np.uint32 if m['i32'] else np.uint16, m['i'], base + m['idx']).reshape(-1, 3).astype(np.int64)
        out.append(P[I])
    return np.concatenate(out)


def waterline(T):
    """Segments where triangles cut the plane y = SEA, as (n, 2, 2) arrays of game x, z."""
    d = T[..., 1] - SEA; s = d > 0; cross = s.any(1) & ~s.all(1); T, d = T[cross], d[cross]; segs = []
    for a, b in ((0, 1), (1, 2), (2, 0)):
        hit = (d[:, a] > 0) != (d[:, b] > 0); t = np.where(hit, d[:, a] / np.where(hit, d[:, a] - d[:, b], 1.), np.nan)
        segs.append(T[:, a, ::2] + (T[:, b, ::2] - T[:, a, ::2]) * t[:, None])
    S = np.stack(segs, 1); ok = ~np.isnan(S[..., 0]); out = []
    for i in range(len(S)):
        p = S[i][ok[i]]
        if len(p) == 2: out.append(p)
    return np.array(out).reshape(-1, 2, 2)


if __name__ == '__main__':
    S = np.concatenate([waterline(load(n)) for n in ('dock', 'reef', 'floor')]); k = PX / SIZE
    X = (S[..., 0] - CENTRE[0]) * k + PX / 2; Y = (S[..., 1] - CENTRE[1]) * k + PX / 2
    lines = [(float(X[i, 0]), float(Y[i, 0]), float(X[i, 1]), float(Y[i, 1])) for i in range(len(S))]
    acc = np.zeros((PX, PX), np.float32)
    for r in np.linspace(.6, REACH * k, STEPS):                       # a stack of ever fatter strokes is a distance field, to within one step
        im = Image.new('L', (PX, PX), 0); dr = ImageDraw.Draw(im); w = max(1, int(round(2 * r)))
        for l in lines: dr.line(l, fill=255, width=w)
        if w > 3:
            for l in lines: dr.ellipse((l[0] - r, l[1] - r, l[0] + r, l[1] + r), fill=255)
        acc += np.asarray(im, np.float32) / 255
    d = 1 - acc / STEPS; im = Image.fromarray((np.clip(d, 0, 1) * 255 + .5).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1))
    p = os.path.join(TMP, 'foam.png'); im.convert('RGB').save(p); print(len(lines), 'waterline segments ->', p)
    from bake import to_ktx
    to_ktx(p, os.path.join(SHIP, 'foam.ktx2'), srgb=False)
