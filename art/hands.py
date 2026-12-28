"""The player's hands: scorched kiln gauntlets with sherds riveted over the knuckles, and a painted porcelain vambrace laced to the forearm.
Three poses of the right hand (open, grip, fist); the game mirrors them for the left. Fingers point along game -Z (Blender +Y), thumb up."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import mats, paint as brush
from bake import Baker

reset(48); B = Baker('hand', 2048 if '--final' in sys.argv else 1024); U = B.util
m_lea = mats.leather('lea', U, base=(.098, .052, .029), rough=.44, grain=150., grime=.65, wear=.8, scale=.12, dark_attr='palm')
m_palm = mats.leather('palm', U, base=(.065, .042, .030), rough=.62, grain=170., grime=.7, wear=.5, scale=.12)                          # the gripping side, blackened
m_cuff = mats.leather('cuff', U, base=(.30, .21, .12), rough=.7, grain=130., grime=.6, wear=.6, scale=.12)
m_thread = mats.simple('thread', U, base=(.52, .40, .24), rough=.85, bump_scale=120., bump_amt=.0006, grime=.5, wear=.3, scale=.12)   # waxed linen, where the pieces are sewn
m_brass = mats.simple('brass', U, base=(.78, .56, .22), rough=.30, metal=1., bump_scale=300., bump_amt=.00008, grime=.7, wear=.6)
m_cloth = mats.simple('cloth', U, base=(.11, .13, .15), rough=.95, bump_scale=1400., bump_amt=.0004, grime=.4, wear=.2)
img = brush.to_image('vam_p', brush.strip(1024, TAU * .043, [(.012, .012, 'solid', 0, dict(a=.8)), (.030, .0015, 'rule', 0, {}), (.036, .075, 'scroll', 2, dict(lw=.0016, seed=4)), (.116, .0015, 'rule', 0, {}),
                                                            (.122, .040, 'lappets', 9, dict(lw=.0012)), (.170, .014, 'solid', 0, dict(a=.8))], .19, seed=2).density())
m_por = mats.ceramic('vam', U, body=(.58, .50, .42), glaze=(.80, .81, .78), paint=img, glaze_attr=None, glazed=1., hot_attr=None, rings=0., scale=.12, craze=75., craze_cover=.30, craze_stain=.7, craze_w=.03, grime=.65, wear=.7, gold_attr='gold', skin=0., crack=5., crack_seed=3., paint_k=(5.6, 4.1, 1.6))
m_brk = mats.ceramic('vam_b', U, body=(.60, .52, .44), glaze_attr=None, glazed=0., rings=0., grime=.3, hot_attr=None, skin=0., speck=1., scale=.12)


def hand(pose):
    c = {'open': .22, 'grip': 1.35, 'fist': 1.25}[pose]; parts = []; welts = []
    palm = blob('palm', 1., 3, .0, 1., 0, scale=(.0175, .052, .048), loc=(0, -.004, 0)); parts.append(palm)
    parts.append(blob('knuck', 1., 2, .0, 1., 0, scale=(.0160, .013, .051), loc=(.002, .040, 0)))
    heel = blob('heel', 1., 2, .0, 1., 0, scale=(.017, .022, .024), loc=(-.004, -.034, -.020)); parts.append(heel)
    fingers = []
    for k in range(4):                                                           # index at the top. Each finger is its own piece, so the seams between them stay sharp
        z = .0355 - k * .0237; L = [.031, .035, .032, .025][k]; r = .0116 - k * .0005; idx = .55 if pose == 'grip' and k == 0 else 1.
        a = c * .72 * idx; x = 0.; y = .043; pts = [(0, y - .020, z, r * 1.10)]
        for j in range(4):
            pts.append((x, y, z, r * (1.06 - j * .075))); x -= math.sin(a) * L * (.8 if j else 1); y += math.cos(a) * L * (.8 if j else 1); a += c * .75 * idx
        for sd in (-1, 1):                                                       # the seam where the back of each finger is sewn to its side
            wl = tube('welt', [(px + pr * .42, py, pz + sd * pr * .62, .0014) for (px, py, pz, pr) in pts[1:-1]], seg=5, sub=14); wl.data.materials.append(m_lea); welts.append(wl)
        f = tube('f%d' % k, pts, seg=12, sub=22, flat=.90, shape=lambda a, t: 1 + .07 * math.exp(-((t - .40) / .05) ** 2) + .06 * math.exp(-((t - .66) / .045) ** 2) - .05 * math.exp(-((t - .52) / .04) ** 2)); smooth(f)
        f.data.materials.append(m_lea); fingers.append(f)
    th = [(-.004, -.022, .028, .0165), (-.014, .004, .050, .0145), (-.018, .028, .066, .0128), (-.020, .048, .074, .0108)] if pose == 'open' else [(-.004, -.022, .028, .0165), (-.024, .0, .040, .0145), (-.042, .022, .038, .0128), (-.050, .036, .024, .0108)]
    parts.append(tube('thumb', th, seg=10, sub=12))
    g = join(parts, 'glove'); mod(g, 'REMESH', mode='VOXEL', voxel_size=.0022); mod(g, 'SMOOTH', factor=.6, iterations=4)
    mod(g, 'DECIMATE', ratio=min(1., 2200 / max(1, tris(g)))); smooth(g); g.data.materials.append(m_lea)
    g = join([g] + fingers + welts, 'glove'); paint(g, 'palm', lambda p, n: max(0., min(1., (-n.x - .05) / .5)))                     # the side that holds things
    # knuckle guard: three sherds on the back of the hand
    sh = []
    for k, (y0, z0, w) in enumerate(((.030, .020, .034), (.026, -.008, .032), (-.008, .006, .046))):
        s = sherd('kn%d' % k, [(0, y0 - .020, z0), (.002, y0, z0), (0, y0 + .022, z0)], w, .0030, .5, 10 + k, nu=4, nv=6, mats_idx=(0, 0, 1), out=(1, 0, 0)); move(s, (.0185, 0, 0))
        s.data.materials.append(m_por); s.data.materials.append(m_brk); uv_planar(s, 'paint', lambda p: (.2 + p.z * 6, .3 + p.y * 3)); paint(s, 'gold', lambda p, n: 1.); sh.append(s)
        for q in (-1, 1):
            rv = blob('rv', .0020, 1, 0, 1, 0, loc=(.0198, y0 + q * .010, z0 + q * w * .17)); rv.data.materials.append(m_brass); sh.append(rv)
    # cuff, vambrace, straps, sleeve
    cuff = lathe('cuff', [(.0235, -.006), (.026, 0), (.0275, .016), (.031, .034), (.0325, .040), (.030, .041)], 20, smooth_n=12); cuff.data.materials.append(m_cuff)
    Lv = .19; vam = lathe('vam', [(.033, .0), (.0355, .004), (.037, .012), (.0405, .07), (.0455, .15), (.048, .182), (.0465, .19), (.044, .186)], 28, smooth_n=22, uv_scale=1 / Lv); vam.data.materials.append(m_por); vam.data.materials.append(m_brk)
    c0 = blob('c', .012, 2, .4, 60., 5, loc=(.036, .0, .078)); c0.data.materials.append(m_brk)
    bands = []
    for zz, rr in ((.006, .0365), (.184, .0485)):
        b = lathe('band', [(rr - .0006, zz - .0045), (rr + .0016, zz - .003), (rr + .0020, zz), (rr + .0016, zz + .003), (rr - .0006, zz + .0045)], 28); b.data.materials.append(m_brass); bands.append(b)
    for zz, rr in ((.055, .0405), (.130, .0445)):
        b = lathe('strap', [(rr + .0004, zz - .006), (rr + .0020, zz - .0055), (rr + .0020, zz + .0055), (rr + .0004, zz + .006)], 28); b.data.materials.append(m_lea); bands.append(b)
        bk = blob('bk', .0045, 1, 0, 1, 0, loc=(rr + .002, 0, zz), scale=(.5, 1.2, 1.4)); bk.data.materials.append(m_brass); bands.append(bk)
    sl = lathe('sleeve', [(.043, .176), (.0505, .196), (.0535, .214), (.0495, .228), (.0545, .246), (.0510, .262), (.0560, .282), (.0555, .30), (.03, .31)], 24, smooth_n=26,
               wob=lambda a, z, t: 1 + .035 * math.sin(a * 3 + z * 60) + .02 * math.sin(a * 7 - z * 95)); sl.data.materials.append(m_cloth)   # a quilted sleeve, rucked where the cuff grips it
    arm = join([cuff, vam] + bands + [sl], 'arm'); boolean(arm, c0)
    for p in arm.data.polygons: p.use_smooth = True
    xf(arm, rot=(math.pi / 2, 0, 0)); apply_xf(arm); xf(arm, scale=(.9, 1, 1.25)); apply_xf(arm); move(arm, (0, -.048, 0))       # forearm runs back from the wrist, taller than wide
    paint(arm, 'gold', lambda p, n: 1.)
    o = join([g] + sh + [arm], pose); smooth(o, math.radians(50)); triangulate(o); return o


objs = []
for i, p in enumerate(('open', 'grip', 'fist')): o = hand(p); objs.append(o)
print('hand tris', {o.name: tris(o) for o in objs})
if '--look' in sys.argv:
    B.neutral()
    for i, o in enumerate(objs): o.location.x = (i - 1) * .16
    studio(); camera((.12, -.26, .40), (.02, .02, 0), 70); render(TMP + '/hand_a.png', 24)
else:
    B.unwrap(objs, angle=66., weights={o.name: 1. for o in objs}); B.bake_util(objs, scale=.12); B.bake(objs, 4); B.save(SHIP)
    export_kmesh(SHIP + '/hand.kmesh', objs)
    B.preview(objs)
    for i, o in enumerate(objs): o.location.x = (i - 1) * .16
    studio(); frame(objs, 140, 25, lens=60); render(TMP + '/hand_a.png', 48)
