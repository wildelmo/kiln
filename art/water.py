"""A tile of harbour water for the shaders: ripple slopes, the caustic net those ripples throw on the seabed, and a foam grain.
  RG: surface slope (d height / dx, dz) scaled to 0..1, B: caustic light, A: foam noise."""
import sys, math; import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from paths import SHIP, TMP


def ocean(n=512, size=10., wind=(1., .35), seed=4, chop=1.):
    """Height field from a wind-wave spectrum, periodic over the tile."""
    rng = np.random.default_rng(seed); k = np.fft.fftfreq(n, d=size / n) * math.tau; kx, kz = np.meshgrid(k, k); kk = np.hypot(kx, kz); kk[0, 0] = 1e-6
    w = np.array(wind) / np.hypot(*wind); cs = (kx * w[0] + kz * w[1]) / kk; L = 1.2
    ph = np.exp(-1 / (kk * L) ** 2) / kk ** 4 * (.25 + .75 * cs ** 2) * np.exp(-(kk * .035) ** 2); ph[0, 0] = 0
    h = np.fft.ifft2((rng.normal(size=(n, n)) + 1j * rng.normal(size=(n, n))) * np.sqrt(ph)).real
    return h / h.std()


def build(n=512, size=10.):
    h = ocean(n, size) * .060 + ocean(n, size, (.3, 1.), 9) * .028          # metres
    d = size / n; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * d); gz = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * d)
    # caustics: drop a ray through every texel, bend it at the surface, see where it lands 1.6 m down
    depth = 1.6; k = depth * .25 / d; y, x = np.mgrid[0:n, 0:n]; lx = (x - gx * k) % n; lz = (y - gz * k) % n
    ca = np.zeros((n, n)); x0 = np.floor(lx).astype(int); z0 = np.floor(lz).astype(int); fx = lx - x0; fz = lz - z0
    for dx, dz, wgt in ((0, 0, (1 - fx) * (1 - fz)), (1, 0, fx * (1 - fz)), (0, 1, (1 - fx) * fz), (1, 1, fx * fz)): np.add.at(ca, ((z0 + dz) % n, (x0 + dx) % n), wgt)
    f = np.fft.fft2(ca); kq = np.fft.fftfreq(n); kx, kz = np.meshgrid(kq, kq); ca = np.fft.ifft2(f * np.exp(-(kx ** 2 + kz ** 2) * 60)).real
    rng = np.random.default_rng(2); fo = np.fft.ifft2(np.fft.fft2(rng.random((n, n))) * np.exp(-(kx ** 2 + kz ** 2) * 500)).real; fo = (fo - fo.min()) / (fo.max() - fo.min())
    S = .5; out = np.dstack([np.clip(gx / S * .5 + .5, 0, 1), np.clip(gz / S * .5 + .5, 0, 1), np.clip((ca - .35) / 3.2, 0, 1), fo])
    print('slope std', gx.std(), gz.std(), 'caustic mean/max', ca.mean(), ca.max())
    return out, S


if __name__ == '__main__':
    from PIL import Image
    from bake import to_ktx
    a, S = build(); p = TMP + '/water.png'; Image.fromarray((a * 255 + .5).astype(np.uint8), 'RGBA').save(p)
    Image.fromarray((a[..., 2] * 255).astype(np.uint8)).save(TMP + '/water_caustic.png')
    to_ktx(p, SHIP + '/water.ktx2', srgb=False)
