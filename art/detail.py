"""A small tiling texture of what a glaze looks like closer than the baked maps can show: crazing, scuffs, the orange-peel of the surface.
R = craze line, G = scuff (rougher above .5), B and A = slope of the micro relief. The game lays it over the floor in world space.
  python3 detail.py"""
import numpy as np, subprocess, os
from PIL import Image
N = 512; rng = np.random.default_rng(7)

def fbm(beta, lo=1, hi=None, seed=0):
    """Periodic noise by shaping the spectrum of white noise: power falls as 1/f^beta between lo and hi cycles per tile."""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((N, N))); fx = np.fft.fftfreq(N) * N; k = np.hypot(*np.meshgrid(fx, fx)); k[0, 0] = 1
    w = k ** (-beta / 2) * (k >= lo) * ((k <= hi) if hi else 1); a = np.real(np.fft.ifft2(f * w)); a -= a.min(); return a / a.max()

def craze(cells, seed, warp=.012):
    """Distance to the nearest cell wall of a periodic Voronoi net, in tile units, with the walls bent a little."""
    r = np.random.default_rng(seed); px = (np.arange(cells)[None, :] + r.uniform(.12, .88, (cells, cells))) / cells; py = (np.arange(cells)[:, None] + r.uniform(.12, .88, (cells, cells))) / cells
    u, v = np.meshgrid((np.arange(N) + .5) / N, (np.arange(N) + .5) / N); u = u + (fbm(2.2, 2, 24, seed + 1) - .5) * warp * 4; v = v + (fbm(2.2, 2, 24, seed + 2) - .5) * warp * 4
    ci = np.floor(u * cells).astype(int); cj = np.floor(v * cells).astype(int); P = []
    for dj in range(-2, 3):
        for di in range(-2, 3):
            ii = ci + di; jj = cj + dj; P.append(np.stack([px[jj % cells, ii % cells] + (ii // cells), py[jj % cells, ii % cells] + (jj // cells)], -1))
    P = np.stack(P, 0); d = np.hypot(P[..., 0] - u, P[..., 1] - v); o = np.argsort(d, 0)[:1]; a = np.take_along_axis(P, o[..., None], 0)[0]
    e = np.full((N, N), 9.)
    for k in range(P.shape[0]):
        b = P[k]; ab = b - a; L = np.hypot(ab[..., 0], ab[..., 1]); ok = L > 1e-6; dd = ((u - (a[..., 0] + b[..., 0]) / 2) * ab[..., 0] + (v - (a[..., 1] + b[..., 1]) / 2) * ab[..., 1]) / np.where(ok, L, 1); e = np.where(ok, np.minimum(e, -dd), e)
    cell = (a[..., 0] * 7.13 + a[..., 1] * 3.71) % 1.; return e, cell

ss = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
e1, c1 = craze(13, 3); e2, c2 = craze(31, 5)
here = ss(fbm(2.6, 1, 8, 11), .30, .62)                                            # crazing comes in patches
line = np.maximum((1 - ss(e1, .0, .0035)) * (.55 + .45 * here), (1 - ss(e2, .0, .0026)) * here * .75)
scuff = np.clip(.5 + (fbm(1.6, 3, 90, 21) - .5) * 1.5 + (fbm(.8, 30, 200, 22) - .5) * .5, 0, 1)
h = -line * 1.0 + (fbm(2.0, 14, 120, 31) - .5) * 1.2 + (c1 - .5) * .25 * (1 - line)             # grooves, orange peel, each plate of glaze tilted a hair
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5; k = .5 / max(np.abs(gx).max(), np.abs(gy).max())
img = np.stack([line, scuff, .5 + gx * k, .5 + gy * k], -1); out = '/home/claude/art/tmp/glaze.png'
Image.fromarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(out)
Image.fromarray((np.clip(np.stack([line, scuff, line * 0 + .5], -1), 0, 1) * 255).astype(np.uint8)).save('/home/claude/art/tmp/glaze_view.png')
B = '/home/claude/tools/node_modules/basis_universal/bin/basisu'
subprocess.run([B, '-ktx2', '-mipmap', '-uastc', '-uastc_level', '2', '-linear', '-output_file', '/home/claude/kiln/assets/h/glaze.ktx2', out], check=True, stdout=subprocess.DEVNULL)
print('glaze.ktx2', os.path.getsize('/home/claude/kiln/assets/h/glaze.ktx2') // 1024, 'KB')
