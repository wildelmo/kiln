"""The harbour up close: the great plate the player stands on, its mooring posts, ropes, stepping plates, and the seabed under them."""
import sys, math, random; import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
from kit import *
import mats, paint
from scenery import Set
from world import *

R_FLOOR, R_PLATE = 7.85, 8.2
POSTS = [(-7.4, 6.6, 1.), (8.0, 5.4, .92), (-9.6, -1.2, 1.05), (9.7, -2.2, 1.)]            # x, y (= -game z), scale
STEPS = [(.5, 15.2, 3.4), (-1., 23.2, 2.7), (-2.5, 30., 2.3), (-13.5, 9.5, 2.7), (14., 8.5, 2.6)]
WHITE = (.80, .81, .78); CLAY = (.58, .50, .42)


def arclen(p): p = np.asarray(p, float); return np.concatenate([[0], np.cumsum(np.hypot(*(p[1:] - p[:-1]).T))])
def planar(o, layer, k, c=(0, 0)):
    if layer not in o.data.uv_layers: o.data.uv_layers.new(name=layer)
    uv = o.data.uv_layers[layer].data
    for l in o.data.loops: co = o.data.vertices[l.vertex_index].co; uv[l.index].uv = (.5 + (co.x - c[0]) / (2 * k), .5 + (co.y - c[1]) / (2 * k))
def zmoss(o, z0=-.30, w=.28): paint_attr(o, 'moss', lambda p, n: (z0 - p.z) / w + .5)
def paint_attr(o, name, fn): from kit import paint as kp; kp(o, name, fn)


def floor(S, px):
    """The top of the great charger."""
    img = paint.to_image('plate_paint', paint.plate(px).density()); gold = paint.to_image('plate_gold', paint.seams(px // 2))
    m = mats.ceramic('floor', S.U, body=CLAY, glaze=WHITE, paint=img, glaze_attr=None, glazed=1., gold_map=gold, hot_attr=None, rings=0., scale=5., craze=40.,
                     grime=.7, wear=.6, speck=.6, skin=0., crack=5., crack_seed=2., paint_k=(6.6, 4.8, 1.9), worn=.30, wet=1., craze_cover=.30, craze_stain=.7)
    o = lathe('floor', [(R_FLOOR, 0), (7.2, 0), (6.4, 0), (5.2, 0), (3.8, 0), (2.4, 0), (1.2, 0), (.4, 0), (.02, 0)], 128)
    planar(o, 'atlas', R_FLOOR / .495); planar(o, 'paint', R_PLATE); o.data.materials.append(m); S.add(o, own_uv=True); return img, gold


def rim(S, img_px=4096):
    """The charger's rolled lip and its outer wall, down under the water."""
    prof = [(.6, -1.3), (2.2, -1.3), (3.8, -1.28), (5.2, -1.25), (6.4, -1.0), (7.2, -.70), (7.8, -.48), (8.14, -.26), (8.27, -.10), (8.29, 0), (8.24, .06), (8.16, .075), (8.06, .05), (7.95, .012), (R_FLOOR, 0), (R_FLOOR - .02, -.012), (R_FLOOR - .05, -.03), (R_FLOOR - .12, -.03), (R_FLOOR - .4, -.03), (6.6, -.03), (4.5, -.03), (2.4, -.03), (.6, -.03)]
    pc = catmull(prof, 60); al = arclen(pc); L = al[-1]; C = TAU * 8.2; z0 = float(al[np.argmin(np.hypot(pc[:, 0] - 7.8, pc[:, 1] + .48))]) - 1.49   # shift band heights to this profile
    st = paint.strip(img_px, C, [(z0 + 1.52, .012, 'rule', 0, {}), (z0 + 1.56, .46, 'scales', 150, dict(rows=2, lw=.012)), (z0 + 2.06, .014, 'rule', 0, {}), (z0 + 2.14, .30, 'solid', 0, dict(a=.7)),
                                 (z0 + 2.49, .012, 'rule', 0, {}), (z0 + 2.55, .03, 'rule', 0, {})], L)
    m = mats.ceramic('rim', S.U, body=CLAY, glaze=WHITE, paint=paint.to_image('rim_paint', st.density()), glaze_attr=None, glazed=1., hot_attr=None, rings=0., scale=4.,
                     craze=40., grime=.7, wear=.8, moss_attr='moss', skin=0., crack=5.)
    mb = mats.ceramic('rim_break', S.U, body=CLAY, glaze_attr=None, glazed=0., rings=0., grime=.3, hot_attr=None, skin=0., speck=1., scale=4.)
    o = lathe('rim', prof, 128, smooth_n=60, uv_scale=1 / L, close_bottom=True, close_top=True, wob=lambda a, z, t: 1 + .0012 * math.sin(a * 3 + 1) + .0008 * math.sin(a * 7)); o.data.materials.append(m); o.data.materials.append(mb)
    cleanup(o, 1e-3); R = random.Random(8)
    for k, a in enumerate((.55, 2.3, 3.5, 4.45, 5.6)):               # bites out of the lip, away from where the player stands
        r = R.uniform(.16, .34); c = blob('c', r, 3, .35, 2.2 / r, k + 3, loc=(math.sin(a) * 8.33, -math.cos(a) * 8.33, R.uniform(-.02, .12)), scale=(1, 1, .8))
        c.data.materials.append(mb); boolean(o, c)
    bm = bmesh.new(); bm.from_mesh(o.data)                         # drop what the floor and the sea hide
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all((math.hypot(v.co.x, v.co.y) < R_FLOOR - .02 and v.co.z > -.2) or v.co.z < -1.1 for v in f.verts)], context='FACES'); bm.to_mesh(o.data); bm.free()
    zmoss(o, -.36, .2); S.add(o); return o


POST = [(.02, -2.6), (.50, -2.6), (.56, -1.2), (.58, .10), (.70, .28), (.745, .40), (.66, .52), (.47, .66), (.43, .80), (.50, 1.0), (.74, 1.30), (.92, 1.70), (.96, 2.05), (.88, 2.40), (.67, 2.68),
        (.51, 2.80), (.48, 2.90), (.585, 2.935), (.60, 3.0), (.52, 3.12), (.36, 3.25), (.20, 3.33), (.105, 3.38), (.095, 3.44), (.17, 3.52), (.205, 3.62), (.15, 3.72), (.02, 3.76)]


def post(S, i, x, y, s, img_px=2048):
    """A mooring post: a lidded jar on a column, roped at the neck. Every post has its own brushwork and its own damage."""
    R = random.Random(40 + i); pc = catmull(POST, 60); al = arclen(pc); at = lambda z: float(np.interp(z, pc[:, 1], al)); L = al[-1]; C = TAU * .80
    def b(z0, z1, kind, n, **kw): return (at(z0), at(z1) - at(z0), kind, n, kw)
    at = lambda z: float(al[1:][np.argmin(np.abs(pc[1:, 1] - z) + (pc[1:, 0] < .05))])
    bands = [b(-.2, .08, 'scales', 14, rows=2, lw=.008), b(.26, .50, 'solid', 0, a=.75), (at(1.0), .012, 'rule', 0, {}), b(1.06, 1.30, 'lappets', 14, lw=.008),
             (at(1.34), .014, 'rule', 0, {}), b(1.40, 2.34, 'scroll', 3, lw=.012, seed=i), (at(2.38), .014, 'rule', 0, {}), b(2.42, 2.68, 'ruyi', 11, lw=.008, down=True),
             b(2.74, 2.90, 'solid', 0, a=.8), b(2.94, 3.0, 'solid', 0, a=.6), b(3.02, 3.30, 'lappets', 12, lw=.007), b(3.44, 3.76, 'solid', 0, a=.85)]
    st = paint.strip(img_px, C, bands, L, seed=i)
    m = mats.ceramic('post%d' % i, S.U, body=CLAY, glaze=WHITE, paint=paint.to_image('post%d_paint' % i, st.density()), glaze_attr=None, glazed=1., hot_attr=None, rings=0.,
                     scale=2.2, craze=46., grime=.75, wear=.85, moss_attr='moss', gold_attr='gold', skin=0., crack=4.5, crack_seed=i * 3.)
    mb = mats.ceramic('post%d_break' % i, S.U, body=CLAY, glaze_attr=None, glazed=0., rings=0., grime=.3, hot_attr=None, skin=0., speck=1., scale=2.2)
    o = lathe('post%d' % i, POST, 40, smooth_n=60, uv_scale=1 / L, close_bottom=True, close_top=True, wob=lambda a, z, t: 1 + .012 * math.sin(a * 2 + i) + .006 * math.sin(a * 5 + z * 3)); o.data.materials.append(m); o.data.materials.append(mb)
    for k in range(2 + i % 2):                                       # knocks: a bite from a moulding, a chip from the lid
        zc = R.choice((.4, 2.1, 3.0, 1.6)); a = R.uniform(0, TAU); rr = R.uniform(.10, .2); rad = float(np.interp(zc, pc[:, 1], pc[:, 0])) + rr * .25
        c = blob('c', rr, 3, .35, 2.4 / rr, i * 9 + k, loc=(math.sin(a) * rad, -math.cos(a) * rad, zc)); c.data.materials.append(mb); boolean(o, c)
    paint_attr(o, 'moss', lambda p, n: (-.42 - p.z) / .3 + .5 + .25 * max(0, n.z)); paint_attr(o, 'gold', lambda p, n: 1. if 1.2 < p.z < 2.7 and i % 2 == 0 else 0.); cleanup(o, 1e-3)
    # rope: turns round the neck, an end hanging
    mr = mats.rope('rope%d' % i, S.U, moss_attr=None); pts = []
    for k in range(44): t = k / 43; a = t * TAU * 3.4 + i; pts.append((math.sin(a) * .515, -math.cos(a) * .515, .615 + t * .25 + .012 * math.sin(a * 2), .062))
    pts += [(pts[-1][0] * 1.22, pts[-1][1] * 1.22, .78, .06), (pts[-1][0] * 1.42, pts[-1][1] * 1.42, .50, .058), (pts[-1][0] * 1.46, pts[-1][1] * 1.46, .22, .05)]
    r = tube('coil%d' % i, pts, seg=6, sub=120); r.data.materials.append(mr)
    for q in (o, r): xf(q, loc=(x, y, 0), rot=(R.uniform(-.02, .02), R.uniform(-.02, .02), R.uniform(0, 6)), scale=(s, s, s))
    S.add(o, 1.25); S.add(r, 1.1); return o


def step(S, i, x, y, r, img, k=1.0):
    """A floating saucer, a stride of a giant apart."""
    R = random.Random(70 + i)
    prof = [(.02, -.95), (r * .5, -.95), (r * .60, -.66), (r * .84, -.44), (r * .975, -.18), (r * 1.018, -.04), (r * 1.016, .05), (r * .992, .088), (r * .966, .06), (r * .95, .0), (r * .7, -.012), (r * .35, -.02), (.02, -.02)]
    m = mats.ceramic('step%d' % i, S.U, body=CLAY, glaze=WHITE, paint=img, glaze_attr=None, glazed=1., hot_attr=None, rings=0., scale=3., craze=44., grime=.7, wear=.8,
                     moss_attr='moss', skin=0., crack=5., crack_seed=i * 1.3)
    mb = mats.ceramic('step%d_break' % i, S.U, body=CLAY, glaze_attr=None, glazed=0., rings=0., grime=.3, hot_attr=None, skin=0., speck=1., scale=3.)
    o = lathe('step%d' % i, prof, 56 if i == 0 else 44, smooth_n=30, close_bottom=True, close_top=True); planar(o, 'paint', r * 1.03); o.data.materials.append(m); o.data.materials.append(mb)
    for j in range(1 + i % 2):
        a = R.uniform(0, TAU); rr = R.uniform(.14, .3); c = blob('c', rr, 3, .35, 2.4 / rr, i * 5 + j, loc=(math.sin(a) * r * 1.03, -math.cos(a) * r * 1.03, R.uniform(-.05, .1))); c.data.materials.append(mb); boolean(o, c)
    zmoss(o, -.34, .2); xf(o, loc=(x, y, -.03), rot=(R.uniform(-.018, .018), R.uniform(-.018, .018), R.uniform(0, 6))); S.add(o, .6 * k); return o


def hawser(S, name, a, b, sag, r=.06):
    mr = bpy.data.materials.get('hawser') or mats.rope('hawser', S.U, moss_attr='moss'); pts = []
    for k in range(9): t = k / 8; pts.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t), r))
    o = tube(name, pts, seg=8, sub=40); o.data.materials.append(mr); zmoss(o, -.5, .2); S.add(o, .8); return o


def seabed(S):
    """Pale sand shelving away from the plate, rucked into low dunes."""
    bm = bmesh.new(); seg = 96; rs = [0., 3, 6, 9, 12, 16, 20, 25, 31, 38, 46, 55, 66, 80]; rings = []
    for j, r in enumerate(rs):
        ring = []
        for i in range(seg if j else 1):
            a = i / seg * TAU; x, y = math.sin(a) * r, -math.cos(a) * r
            z = -2.25 - 4.2 * (r / 80) ** 1.5 + .28 * noise.noise(Vector((x * .07, y * .07, 1.3))) + .10 * noise.noise(Vector((x * .23, y * .23, 4.1)))
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for i in range(seg): bm.faces.new((rings[0][0], rings[1][i], rings[1][(i + 1) % seg]))
    for j in range(1, len(rs) - 1):
        for i in range(seg): i2 = (i + 1) % seg; bm.faces.new((rings[j][i], rings[j + 1][i], rings[j + 1][i2], rings[j][i2]))
    bm.normal_update(); o = new_obj('seabed', bm); smooth(o); planar(o, 'atlas', 80 / .495); o.data.materials.append(mats.sand('sand')); S.add(o, own_uv=True); return o


def build(final=False):
    """Returns the sets: floor (its own 4K sheet), dock (rim, posts, ropes, stepping plates), bed (seabed, lightmap only)."""
    F = Set('floor', 4096 if final else 2048, scale=5.); D = Set('dock', 4096 if final else 1024, scale=2.5); Bd = Set('bed', 256)
    img, gold = floor(F, 4096 if final else 2048); rim(D, 4096 if final else 2048)
    for i, (x, y, s) in enumerate(POSTS): post(D, i, x, y, s, 2048 if final else 1024)
    for i, (x, y, r) in enumerate(STEPS): step(D, i, x, y, r, img)
    hawser(D, 'haw0', (-7.05, 7.0, .76), (-2.55, 13.3, .06), .42); hawser(D, 'haw1', (7.65, 5.78, .70), (3.55, 13.6, .06), .38)
    hawser(D, 'haw2', (-7.9, 6.75, .76), (-11.3, 8.3, .06), .32); hawser(D, 'haw3', (8.5, 5.55, .70), (11.9, 7.4, .06), .3)
    hawser(D, 'haw4', (-.7, 18.45, .05), (-1.15, 20.6, .05), .14, .045); hawser(D, 'haw5', (1.6, 18.4, .05), (.5, 20.75, .05), .16, .045)
    seabed(Bd)
    return F, D, Bd
