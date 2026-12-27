"""The middle distance of the harbour, as real geometry so it shifts against the far shore when the player moves:
a wrecked teapot the size of a house, the handle of a lost cup standing as an arch, sherds in the shallows, crockery on the seabed."""
import sys, math, random; import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
from kit import *
import mats, paint
from scenery import Set
from world import *
from near import arclen, planar, zmoss, paint_attr, WHITE, CLAY, POST


def uv_mul(o, layer, su, sv):
    for d in o.data.uv_layers[layer].data: d.uv = (d.uv[0] * su, d.uv[1] * sv)


def glazed(S, name, img, scale, seed=0., **kw):
    args = dict(body=CLAY, glaze=WHITE, paint=img, glaze_attr=None, glazed=1., hot_attr=None, rings=0., scale=scale, craze=44., grime=.8, wear=.85, moss_attr='moss', skin=0., crack=5., crack_seed=seed); args.update(kw)
    return mats.ceramic(name, S.U, **args), mats.ceramic(name + '_break', S.U, body=CLAY, glaze_attr=None, glazed=0., rings=0., grime=.4, hot_attr=None, skin=0., speck=1., scale=scale, moss_attr='moss')


def teapot(S, x, y, px):
    """Lying on its side where the tide left it: spout to the sky, lid gone, a hole stove in its flank."""
    outer = [(.3, -5.2), (2.6, -5.2), (3.0, -4.95), (3.5, -4.6), (4.8, -3.5), (5.8, -1.6), (6.2, .4), (5.8, 2.4), (4.6, 4.0), (3.3, 4.85), (2.75, 5.1), (2.7, 5.35)]
    inner = [(2.4, 5.3), (2.45, 4.95), (3.1, 4.5), (4.3, 3.7), (5.4, 2.3), (5.8, .4), (5.4, -1.5), (4.5, -3.2), (2.6, -4.6), (.3, -4.8)]
    pc = catmull(outer + inner, 50); al = arclen(pc); L = al[-1]; no = int(np.argmax(pc[:, 1])); at = lambda z: float(np.interp(z, pc[:no, 1], al[:no])); C = TAU * 6.2
    b = lambda z0, z1, kind, n, **kw: (at(z0), at(z1) - at(z0), kind, n, kw)
    st = paint.strip(px, C, [b(-4.9, -4.55, 'solid', 0, a=.8), b(-4.4, -3.0, 'lappets', 18, lw=.05), (at(-2.8), .07, 'rule', 0, {}), b(-2.5, 2.2, 'scroll', 4, lw=.075, seed=21), (at(2.45), .07, 'rule', 0, {}),
                             b(2.7, 4.0, 'ruyi', 12, lw=.05, down=True), b(4.3, 5.3, 'solid', 0, a=.85)], L, seed=4)
    m, mb = glazed(S, 'teapot', paint.to_image('teapot_paint', st.density()), 7., 3.)
    o = lathe('teapot', outer + inner, 56, smooth_n=50, uv_scale=1 / L, close_bottom=True, close_top=True, wob=lambda a, z, t: 1 + .012 * math.sin(a * 2 + 1) + .006 * math.sin(a * 5 + z)); o.data.materials.append(m); o.data.materials.append(mb)
    for k, (a, z, r) in enumerate(((2.2, 1.2, 2.5), (4.4, -2.6, 1.5), (.3, 5.2, 1.1))):       # stove in, knocked, a bite from the mouth
        rad = float(np.interp(z, pc[:no, 1], pc[:no, 0])); c = blob('c', r, 3, .4, 1.6 / r, 30 + k, loc=(math.sin(a) * rad, -math.cos(a) * rad, z)); c.data.materials.append(mb); boolean(o, c)
    # spout: an S from the belly, cut off clean by the potter, chipped since
    sp = tube('spout', [(5.0, 0, -2.2, 1.75), (7.3, 0, -1.6, 1.45), (9.0, 0, .6, 1.05), (9.9, 0, 3.2, .78), (11.0, 0, 5.2, .62)], seg=20, sub=26, cap=False); uv_mul(sp, 'paint', 1, 1 / 12.)
    stp = paint.strip(px // 2, TAU * 1.2, [(0., 3.2, 'solid', 0, dict(a=.8)), (3.5, .06, 'rule', 0, {}), (4., 5.5, 'scroll', 1, dict(lw=.06, seed=8)), (10.2, .06, 'rule', 0, {}), (10.5, 1.5, 'solid', 0, dict(a=.85))], 12., seed=6)
    ms, _ = glazed(S, 'spout', paint.to_image('spout_paint', stp.density()), 7., 5.); sp.data.materials.append(ms)
    mod(sp, 'SOLIDIFY', thickness=.16, offset=1.)
    # what is left of the handle: two stumps
    st0 = tube('stump0', [(-5.2, 0, 2.6, 1.0), (-6.6, 0, 3.4, .95), (-7.8, 0, 3.3, .9)], seg=14, sub=8, flat=.7); st1 = tube('stump1', [(-5.6, 0, -2.2, 1.0), (-7.0, 0, -2.5, .9), (-7.9, 0, -1.9, .85)], seg=14, sub=8, flat=.7)
    for k, s in enumerate((st0, st1)):
        s.data.materials.append(m); s.data.materials.append(mb); c = blob('c', 1.3, 3, .4, 1.4, 50 + k, loc=(-8.5, 0, 3.3 if k == 0 else -1.6)); c.data.materials.append(mb); boolean(s, c)
        for d in s.data.uv_layers['paint'].data: d.uv = (.01, .01)
    o = join([o, sp, st0, st1], 'teapot')
    xf(o, rot=(0, math.radians(-52), 0)); apply_xf(o); xf(o, loc=(x, y, .2), rot=(math.radians(8), 0, math.radians(200))); apply_xf(o)
    zmoss(o, -.2, .9); S.add(o, 1.5); return o


def arch(S, x, y, px):
    """A cup handle, both feet in the sea, a piece of the cup still hanging from it."""
    pts = [(-3.6, 0, -4.2, 1.15), (-3.9, 0, .5, 1.2), (-3.2, 0, 4.8, 1.1), (-.6, 0, 7.6, 1.0), (2.4, 0, 6.8, 1.0), (4.0, 0, 3.2, 1.15), (3.5, 0, -4.2, 1.25)]
    strap = lambda a, t: 1 - .26 * math.exp(-(((a + math.pi) % TAU - math.pi) / .5) ** 2) + .08 * math.exp(-((abs((a + math.pi) % TAU - math.pi) - .9) / .3) ** 2)
    o = tube('arch', pts, seg=18, sub=44, flat=.62, shape=strap); L = 26.; uv_mul(o, 'paint', 1, 1 / L)
    st = paint.strip(px, TAU * 1.0, [(1.5, 3., 'solid', 0, dict(a=.75)), (4.8, .06, 'rule', 0, {}), (5.2, 14., 'scroll', 1, dict(lw=.07, seed=13)), (19.5, .06, 'rule', 0, {}), (20., 5., 'lappets', 5, dict(lw=.05))], L, seed=9)
    m, mb = glazed(S, 'arch', paint.to_image('arch_paint', st.density()), 5., 9.); o.data.materials.append(m); o.data.materials.append(mb)
    c = blob('c', .9, 3, .4, 2., 61, loc=(-4.4, 0, 2.6)); c.data.materials.append(mb); boolean(o, c)
    w = sherd('wall', [(0, -.2, -4.5), (0, .0, -.5), (0, .4, 3.4), (0, .9, 6.2)], 8.5, .42, .45, 71, nu=10, nv=18, mats_idx=(0, 0, 1), out=(1, 0, 0)); w.data.materials.append(m); w.data.materials.append(mb)
    for d in w.data.uv_layers['paint'].data: d.uv = (.3 + d.uv[0] * .01, .22)
    xf(w, loc=(4.6, 0, 0), rot=(0, 0, math.pi / 2)); apply_xf(w); o = join([o, w], 'arch')
    xf(o, loc=(x, y, 0), rot=(math.radians(5), math.radians(-7), math.radians(-28))); apply_xf(o); zmoss(o, -.2, .8); S.add(o, 1.2); return o


def sherds(S, img):
    """Pieces of plate standing in the shallows, and what the tide has not yet covered on the sand round the great plate."""
    R = random.Random(15); m, mb = glazed(S, 'sherd', img, 4., 11.)
    for k, (x, y, h, wd) in enumerate(((-9, 27, 5.5, 4.2), (11.5, 36, 7.5, 5.5), (-27, 22, 4.5, 3.8), (27, 46, 9, 6.5), (-4, 47, 6.5, 5), (-33, 52, 10, 7), (17, 15.5, 3.2, 2.6))):
        o = sherd('sherd%d' % k, [(0, -1.5, 0), (0, h * .3, R.uniform(-.2, .2)), (0, h * .7, R.uniform(-.3, .3)), (0, h, 0)], wd, .22, R.uniform(.2, .5), 80 + k, nu=8, nv=14, mats_idx=(0, 0, 1), out=(0, 0, 1))
        o.data.materials.append(m); o.data.materials.append(mb); planar(o, 'paint', 8.2, (R.uniform(-5, 5), R.uniform(-5, 5)))
        xf(o, rot=(math.radians(R.uniform(52, 80)), R.uniform(-.25, .25), R.uniform(0, 6))); apply_xf(o); xf(o, loc=(x, y, -2.4)); apply_xf(o); zmoss(o, -.3, .7); S.add(o, .7)
    # drowned crockery: plates and jars half in the sand, close enough to see through the water
    for k in range(11):
        a = R.uniform(-2.6, 2.6); d = R.uniform(9.6, 17); x, y = math.sin(a) * d, math.cos(a) * d; r = R.uniform(.7, 1.6)
        if k % 3 == 2:
            o = lathe('crock%d' % k, [(q[0] * .55, q[1] * .55) for q in POST[3:]], 14, smooth_n=26, close_bottom=True, close_top=True)
            for dd in o.data.uv_layers['paint'].data: dd.uv = (.5 + dd.uv[0] * .15, .5 + dd.uv[1] * .02)
            xf(o, rot=(math.radians(R.uniform(70, 100)), 0, R.uniform(0, 6)))
        else:
            o = lathe('crock%d' % k, [(.02, -.1), (r * .5, -.1), (r * .62, -.04), (r * .9, .06), (r, .14), (r * .97, .17), (r * .85, .09), (r * .55, .02), (.02, .02)], 20, smooth_n=14, close_bottom=True, close_top=True); planar(o, 'paint', r * 1.02)
            if k % 2: c = blob('c', r * .7, 3, .4, 1.2 / r, 90 + k, loc=(r * .8, 0, 0)); c.data.materials.append(mb); o.data.materials.append(m); o.data.materials.append(mb); boolean(o, c)
            xf(o, rot=(math.radians(R.uniform(5, 50)), R.uniform(-.3, .3), R.uniform(0, 6)))
        if not o.data.materials: o.data.materials.append(m); o.data.materials.append(mb)
        apply_xf(o); zb = -2.25 - 4.2 * (d / 80) ** 1.5; xf(o, loc=(x, y, zb + R.uniform(.0, .25))); apply_xf(o); paint_attr(o, 'moss', lambda p, n: .35 + .5 * n.z); S.add(o, .35)


def build(final=False, img=None):
    S = Set('reef', 2048 if final else 1024, scale=6.)
    teapot(S, -17., 40., 2048 if final else 1024); arch(S, 21., 27., 2048 if final else 1024)
    sherds(S, img or bpy.data.images.get('plate_paint') or paint.to_image('plate_paint', paint.plate(1024).density()))
    return S


if __name__ == '__main__':
    sc = reset(32); S = build(); S.B.neutral(); sky_world(); sun_lamp()
    import sky; sky.sea_plane()
    print('reef tris', sum(tris(o) for o in S.objs), {o.name: tris(o) for o in S.objs})
    sc.render.resolution_x, sc.render.resolution_y = 960, 540; camera(EYE, (0, 40, 3), 24); sc.view_settings.exposure = math.log2(.86); render(TMP + '/mid_eye.png', 16)
