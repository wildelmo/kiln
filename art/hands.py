"""The player's hands: scorched kiln gauntlets with sherds riveted over the knuckles, and a painted porcelain vambrace laced to the forearm.
Three poses of the right hand (open, grip, fist); the game mirrors them for the left. Fingers point along game -Z (Blender +Y), thumb up."""
import sys; sys.path.insert(0, '/home/claude/kiln/art')
from kit import *
import mats, paint as brush
from bake import Baker

reset(48); B = Baker('hand', 2048 if '--final' in sys.argv else 1024); U = B.util
m_lea = mats.simple('lea', U, base=(.135, .075, .042), rough=.62, bump_scale=900., bump_amt=.00025, grime=.6, wear=.75)
m_palm = mats.simple('palm', U, base=(.07, .045, .032), rough=.75, bump_scale=700., bump_amt=.0003, grime=.7, wear=.5)             # the gripping side, blackened
m_cuff = mats.simple('cuff', U, base=(.30, .22, .13), rough=.85, bump_scale=500., bump_amt=.0003, grime=.6, wear=.5)
m_brass = mats.simple('brass', U, base=(.78, .56, .22), rough=.30, metal=1., bump_scale=300., bump_amt=.00008, grime=.7, wear=.6)
m_cloth = mats.simple('cloth', U, base=(.11, .13, .15), rough=.95, bump_scale=1400., bump_amt=.0004, grime=.4, wear=.2)
img = brush.to_image('vam_p', brush.strip(1024, TAU * .043, [(.012, .012, 'solid', 0, dict(a=.8)), (.030, .0015, 'rule', 0, {}), (.036, .075, 'scroll', 2, dict(lw=.0016, seed=4)), (.116, .0015, 'rule', 0, {}),
                                                            (.122, .040, 'lappets', 9, dict(lw=.0012)), (.170, .014, 'solid', 0, dict(a=.8))], .19, seed=2).density())
m_por = mats.ceramic('vam', U, body=(.58, .50, .42), glaze=(.80, .81, .78), paint=img, glaze_attr=None, glazed=1., hot_attr=None, rings=0., scale=.12, craze=40., craze_cover=.15, craze_stain=.8, craze_w=.04, grime=.65, wear=.7, gold_attr='gold', skin=0., crack=5., crack_seed=3., paint_k=(5.6, 4.1, 1.6))
m_brk = mats.ceramic('vam_b', U, body=(.60, .52, .44), glaze_attr=None, glazed=0., rings=0., grime=.3, hot_attr=None, skin=0., speck=1., scale=.12)


def hand(pose):
    c = {'open': .22, 'grip': 1.35, 'fist': 1.25}[pose]; parts = []; welts = []
    palm = blob('palm', 1., 3, .0, 1., 0, scale=(.0165, .052, .043), loc=(0, -.004, 0)); parts.append(palm)
    parts.append(blob('knuck', 1., 2, .0, 1., 0, scale=(.0150, .013, .046), loc=(.002, .040, 0)))
    heel = blob('heel', 1., 2, .0, 1., 0, scale=(.017, .022, .024), loc=(-.004, -.034, -.020)); parts.append(heel)
    for k in range(4):                                                           # index at the top
        z = .031 - k * .0205; L = [.030, .034, .031, .024][k]; r = .0118 - k * .0006; idx = .55 if pose == 'grip' and k == 0 else 1.
        a = c * .72 * idx; x = 0.; y = .043; pts = [(0, y - .014, z, r * 1.08)]
        for j in range(4):
            pts.append((x, y, z, r * (1.05 - j * .07))); x -= math.sin(a) * L * (.8 if j else 1); y += math.cos(a) * L * (.8 if j else 1); a += c * .75 * idx
        for sd in (-1, 1):                                                       # the seam where the back of each finger is sewn to its side
            wl = tube('welt', [(px, py, pz + sd * pr * .86, .0015) for (px, py, pz, pr) in pts[1:]], seg=5, sub=14); wl.data.materials.append(m_lea); welts.append(wl)
        parts.append(tube('f%d' % k, pts, seg=10, sub=18, shape=lambda a, t: 1 + .10 * math.exp(-((t - .36) / .06) ** 2) + .08 * math.exp(-((t - .64) / .05) ** 2)))                    # padded joints
    th = [(-.004, -.022, .028, .0165), (-.014, .004, .050, .0145), (-.018, .028, .066, .0128), (-.020, .048, .074, .0108)] if pose == 'open' else [(-.004, -.022, .028, .0165), (-.024, .0, .040, .0145), (-.042, .022, .038, .0128), (-.050, .036, .024, .0108)]
    parts.append(tube('thumb', th, seg=10, sub=12))
    wl = tube('welt', [(th[0][0] + .0165 * math.cos(t) * .2 + .004, th[0][1] + .019 * math.cos(t), th[0][2] + .019 * math.sin(t), .0015) for t in np.linspace(-.6, 2.8, 12)], seg=5, sub=20); wl.data.materials.append(m_lea); welts.append(wl)   # and round the root of the thumb
    g = join(parts, 'glove'); mod(g, 'REMESH', mode='VOXEL', voxel_size=.0022); mod(g, 'SMOOTH', factor=.6, iterations=4)
    mod(g, 'DECIMATE', ratio=min(1., 2600 / max(1, tris(g)))); smooth(g); g.data.materials.append(m_lea); g.data.materials.append(m_palm)
    for p in g.data.polygons: p.material_index = 1 if p.normal.x < -.35 else 0                                                       # the side that holds things
    # knuckle guard: three sherds on the back of the hand
    sh = []
    for k, (y0, z0, w) in enumerate(((.030, .020, .034), (.026, -.008, .032), (-.008, .006, .046))):
        s = sherd('kn%d' % k, [(0, y0 - .020, z0), (.002, y0, z0), (0, y0 + .022, z0)], w, .0030, .5, 10 + k, nu=4, nv=6, mats_idx=(0, 0, 1), out=(1, 0, 0)); move(s, (.0185, 0, 0))
        s.data.materials.append(m_por); s.data.materials.append(m_brk); uv_planar(s, 'paint', lambda p: (.2 + p.z * 6, .3 + p.y * 3)); paint(s, 'gold', lambda p, n: 1.); sh.append(s)
        for q in (-1, 1):
            rv = blob('rv', .0022, 1, 0, 1, 0, loc=(.0205, y0 + q * .015, z0 + q * w * .28)); rv.data.materials.append(m_brass); sh.append(rv)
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
    sl = lathe('sleeve', [(.043, .176), (.050, .20), (.055, .30), (.03, .31)], 18, smooth_n=8); sl.data.materials.append(m_cloth)
    arm = join([cuff, vam] + bands + [sl], 'arm'); boolean(arm, c0)
    for p in arm.data.polygons: p.use_smooth = True
    xf(arm, rot=(math.pi / 2, 0, 0)); apply_xf(arm); xf(arm, scale=(.9, 1, 1.25)); apply_xf(arm); move(arm, (0, -.048, 0))       # forearm runs back from the wrist, taller than wide
    paint(arm, 'gold', lambda p, n: 1.)
    o = join([g] + welts + sh + [arm], pose); smooth(o, math.radians(50)); triangulate(o); return o


objs = []
for i, p in enumerate(('open', 'grip', 'fist')): o = hand(p); objs.append(o)
print('hand tris', {o.name: tris(o) for o in objs})
if '--look' in sys.argv:
    B.neutral()
    for i, o in enumerate(objs): o.location.x = (i - 1) * .16
    studio(); camera((-.10, -.55, .22), (0, .0, .0), 60); render('/home/claude/art/tmp/hand_a.png', 24)
else:
    B.unwrap(objs, angle=66., weights={o.name: 1. for o in objs}); B.bake_util(objs, scale=.12); B.bake(objs, 4); B.save('/home/claude/kiln/assets/h')
    export_kmesh('/home/claude/kiln/assets/h/hand.kmesh', objs)
    B.preview(objs)
    for i, o in enumerate(objs): o.location.x = (i - 1) * .16
    studio(); frame(objs, 140, 25, lens=60); render('/home/claude/art/tmp/hand_a.png', 48)
