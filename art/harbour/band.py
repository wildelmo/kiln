"""Photograph the far shore from the player's eyes: a strip of panorama (all the way round, from just under the horizon to above
the kiln) holding only the land, cut out with soft edges, to lay over the sky. Written as two half-turn textures.
  bl/bin/python band.py [--q 4]"""
import sys, math; import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from kit import *
from world import *
import far, sky, bake
from PIL import Image

LAT = (-6., 38.)
q = int(sys.argv[sys.argv.index('--q') + 1]) if '--q' in sys.argv else 4
sc = reset(48); sky_world(); sun_lamp(); far.build()
sea = sky.sea_plane(); sea.visible_camera = False                       # the game draws its own sea: here it only mirrors light back onto the shore
bpy.ops.mesh.primitive_plane_add(size=120000, location=(0, 0, SEA + .02)); cut = bpy.context.object; cut.is_holdout = True
for k in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter', 'visible_shadow'): setattr(cut, k, False)
sc.render.film_transparent = True; sc.cycles.max_bounces = 6; sc.cycles.volume_bounces = 3
W, H = 8192 // q, 1024 // q
pano(res=(W, H), lat=LAT); render_exr(TMP + '/band.exr', 64 if q < 3 else 32)
a = load_exr(TMP + '/band.exr'); al = np.clip(a[..., 3:4], 0, 1); rgb = np.where(al > 1e-4, a[..., :3] / np.maximum(al, 1e-4), 0)
# what burns brighter than sunlit porcelain glows: lift it out, blur it at two sizes at a quarter of the size, lay it back over land and sky alike
def blur(x, sg):
    k = np.exp(-.5 * (np.arange(-int(sg * 3), int(sg * 3) + 1) / sg) ** 2); k /= k.sum()
    x = np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 0, x); return np.stack([np.convolve(np.concatenate([r[-len(k):], r, r[:len(k)]]), k, 'same')[len(k):-len(k)] for r in x])
fire = np.clip((a[..., 0] - 1.) / 1.2, 0, 1) * np.clip((a[..., 0] - 2.5 * a[..., 1]) / (a[..., 0] + 1e-3) * 2., 0, 1); hot = a[..., :3] * fire[..., None]      # fire only: not the sun's glint on gold, not a stray bright sample
hot = hot[: H // 4 * 4, : W // 4 * 4].reshape(H // 4, 4, W // 4, 4, 3).mean((1, 3)); s4 = max(1., 8. / q)
glow = sum(np.dstack([blur(hot[..., c], sg) for c in range(3)]) * g for sg, g in ((s4 * .5, .20), (s4 * 1.4, .05)))
glow = np.dstack([np.asarray(Image.fromarray(glow[..., c].astype(np.float32)).resize((W, H), Image.BILINEAR)) for c in range(3)])
pm = np.dstack([tonemap(rgb + glow) * al + tonemap(glow) * (1 - al), al])   # premultiplied in display space: filters cleanly, blends with ONE, 1 - a
front = pm[:, W // 4: 3 * W // 4]; back = np.concatenate([pm[:, 3 * W // 4:], pm[:, :W // 4]], 1)
for name, im in (('band0', front), ('band1', back)):
    p = f'{TMP}/{name}.png'; Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(p); bake.to_ktx(p, f'{SHIP}/{name}.ktx2', srgb=False, rdo=1.5)
# the strip hangs on a wall that follows the shoreline, so the land keeps its place on the water when the player ducks or steps aside
N, M = 256, 10; ex, ey, ez = EYE; lon = np.radians(np.arange(2 * N) * 180. / N - 180.); dx, dy = np.sin(lon), np.cos(lon); r = np.full(2 * N, np.inf)
for o in bpy.data.objects:
    if o.type != 'MESH' or o.name in (sea.name, cut.name) or o.name.startswith('surf'): continue
    bb = np.array([o.matrix_world @ Vector(c) for c in o.bound_box])
    if bb[:, 2].min() > SEA + 1 or bb[:, 2].max() < SEA: continue
    cx, cy = bb[:, 0].mean() - ex, bb[:, 1].mean() - ey; rad = o.get('rsea') or max(np.ptp(bb[:, 0]), np.ptp(bb[:, 1])) / 2
    t = cx * dx + cy * dy; p2 = cx * cx + cy * cy - t * t; hit = t - np.sqrt(np.maximum(rad * rad - p2, 0)); ok = (p2 < rad * rad) & (hit > 20); r[ok] = np.minimum(r[ok], hit[ok])
r = np.clip(r, 45, 320); idx = np.arange(2 * N); has = np.isfinite(r) & (r < 320)
r = np.interp(idx, np.concatenate([idx[has] - 2 * N, idx[has], idx[has] + 2 * N]), np.tile(r[has], 3))
r = np.min([np.roll(r, k) for k in range(-2, 3)], 0); kern = np.exp(-.5 * (np.arange(-9, 10) / 3.) ** 2); kern /= kern.sum(); r = np.convolve(np.tile(r, 3), kern, 'same')[2 * N: 4 * N]
lat = np.radians(np.linspace(LAT[1], LAT[0], M + 1)); parts = []
for name, j0 in (('band0', N // 2), ('band1', 3 * N // 2)):
    j = (j0 + np.arange(N + 1)) % (2 * N); rr, sx, cy = r[j], dx[j], dy[j]
    P = np.stack([np.tile(ex + rr * sx, M + 1), ez + np.outer(np.tan(lat), rr).ravel(), -np.tile(ey + rr * cy, M + 1)], 1)
    UV = np.stack([np.tile(np.arange(N + 1) / N, M + 1), np.repeat(np.arange(M + 1) / M, N + 1)], 1); Nn = np.stack([-np.tile(sx, M + 1), np.zeros(len(P)), np.tile(cy, M + 1)], 1)
    q = (np.arange(M)[:, None] * (N + 1) + np.arange(N)[None]).ravel(); I = np.stack([q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2], 1).ravel()
    parts.append((name, (P, Nn, UV, I)))
# where the fire is on the front strip (u0, u1, v0, v1), so the game can set it flowing there and nowhere else
fp = np.array([o.matrix_world @ v.co for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name.split('.')[0] in ('lava', 'pool', 'mouth') for v in o.data.vertices]) - np.array(EYE)
flon = np.degrees(np.arctan2(fp[:, 0], fp[:, 1])); flat = np.degrees(np.arctan2(fp[:, 2], np.hypot(fp[:, 0], fp[:, 1])))
fire_uv = [round(float(v), 4) for v in ((flon.min() - 1 + 90) / 180, (flon.max() + 1 + 90) / 180, (LAT[1] - min(flat.max() + 1, LAT[1])) / (LAT[1] - LAT[0]), (LAT[1] - max(flat.min() - 1, LAT[0])) / (LAT[1] - LAT[0]))]
write_kmesh(SHIP + '/band.kmesh', parts, {'lat': LAT, 'fire': fire_uv}); print('fire window', fire_uv); print('shore wall from', float(r.min()), 'to', float(r.max()), 'm')
# a look at the result over a flat sky colour
bg = np.array([.45, .60, .82]); Image.fromarray(((front[..., :3] + bg * (1 - front[..., 3:4])) * 255).astype(np.uint8)).save(TMP + '/band_front.png')
print('land covers', float(al.mean()))
