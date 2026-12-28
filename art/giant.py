"""The Keeper of the harbour: a great oxblood jar that has been broken and put back together more than once. Whoever mended it
used what was to hand: a sherd of a blue-and-white jar and a slab of black stoneware are let into its wall with gold (yobitsugi),
one forearm and one shoulder come from other pots. It has no head, only a snapped neck that burns, and its chest is stove in over the fire."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature import *
import paint as brush

reset(48); C = Creature('giant', 2048 if '--final' in sys.argv else 1024); U = C.B.util; LOOK = '--look' in sys.argv
K = 2.2                                                                    # feature scale: it is 2.5 times life size
red = dict(body=(.46, .40, .34), glaze=(.30, .016, .020), glaze_thin=(.66, .60, .46), glaze_deep=(.085, .004, .010), glaze_attr='glaze', soot_attr='soot', drip=.10, drip_scale=5., craze=30., craze_stain=.6, craze_cover=.2, craze_w=.04,
           wear=.8, grime=.5, rings=70., gloss=.06, gold_attr='gold', crack=3.2, speck=.6, scale=K)
m_red = mats.ceramic('g_red', U, hot_attr=None, crack_seed=5., **red)
white = dict(body=(.60, .55, .50), glaze=(.78, .79, .77), glaze_attr='glaze', soot_attr='soot', drip=.03, craze=28., craze_stain=.8, craze_cover=.12, craze_w=.04, wear=.7, grime=.55, rings=0., gloss=.07, gold_attr='gold', crack=3.6, scale=K)
m_iron = mats.ceramic('g_iron', U, body=(.20, .16, .13), glaze=(.030, .022, .018), glaze_thin=(.34, .15, .05), glaze_deep=(.012, .010, .009), glaze_attr='glaze', soot_attr='soot', hot_attr=None, drip=.08, craze=0., craze_stain=0.,
                      wear=.9, grime=.5, rings=50., gloss=.08, gold_attr='gold', crack=3., crack_seed=9., speck=1., scale=K, moss_attr='moss')
m_in = mats.ceramic('g_in', U, body=(.085, .06, .05), glaze_attr=None, glazed=0., rings=30., grime=.6, hot_attr='hot', skin=0., scale=K)
m_brk = mats.ceramic('g_break', U, body=(.56, .50, .43), glaze_attr=None, glazed=0., rings=0., grime=.3, hot_attr='hot', skin=0., speck=1., scale=K)
m_gold = mats.simple('g_gold', U, base=(.95, .66, .22), rough=.30, metal=1., grime=.25, wear=.2, scale=K)
m_lava = mats.lava('g_lava', U, crust=.5, scale=.9); m_ember = mats.lava('g_ember', U, crust=1.0, scale=.40, gain=.8); m_cut = bpy.data.materials.new('g_cut')
def attrs(o, glaze=lambda p, n: 1., soot=lambda p, n: 0., hot=lambda p, n: 0., gold=lambda p, n: 1., moss=lambda p, n: 0.):
    paint(o, 'glaze', glaze); paint(o, 'soot', soot); paint(o, 'hot', hot); paint(o, 'gold', gold); paint(o, 'moss', moss); return o
def arc(prof, n=60): p = catmull(prof, n); return float(np.hypot(*(p[1:] - p[:-1]).T).sum())
def bw(name, circ, H, bands, seed, **kw):
    img = brush.to_image(name, brush.strip(1024, circ, bands, H, seed=seed).density()); return mats.ceramic(name, U, paint=img, hot_attr=None, **{**white, **kw})
def drop(o, m):
    """Remove the faces a cutter left behind, so two pieces of one wall meet edge to edge."""
    k = [i for i, s in enumerate(o.material_slots) if s.material == m]
    if not k: return o
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == k[0]], context='FACES'); bm.to_mesh(o.data); bm.free(); return o
def ember(r, seed, loc=(0, 0, 0), sc=(1, 1, 1)): e = blob('e', r, 2, .22, 5. / r * .2, seed, loc=loc, scale=sc); smooth(e); e.data.materials.append(m_ember); return e

# ------------------------------------------------------------------ body
SEG = 96
OUT = [(0, -1.02), (.42, -1.0), (.78, -.80), (1.04, -.36), (1.095, .02), (1.112, .09), (1.10, .16), (1.0, .52), (.74, .84), (.50, 1.0), (.42, 1.08), (.46, 1.14)]
INN = [(.37, 1.14), (.34, 1.05), (.44, .95), (.67, .80), (.91, .50), (1.01, .12), (.95, -.34), (.70, -.74), (.36, -.92), (0, -.94)]
wb = lambda a, z: 1 + .022 * math.sin(a * 2 + 1.) + .012 * math.sin(a * 5 - z * 3.)
PO = catmull(OUT, 80); Lb = arc(OUT)
def Rz(z): return float(np.interp(z, PO[:, 1], PO[:, 0]))
def surf(phi, u, z, lift=0.):
    """Point on the jar's outside where a line shot along direction phi (0 = front), u to the side, meets it."""
    R = Rz(z)
    for _ in range(3):
        s = math.sqrt(max(1e-4, R * R - u * u)); x = math.cos(phi) * u + math.sin(phi) * s; y = math.sin(phi) * u - math.cos(phi) * s; R = Rz(z) * wb(math.atan2(x, -y), z)
    k = 1 + lift / R; return Vector((x * k, y * k, z))
m_patch = bw('g_patch', TAU * 1.1, Lb, [(1.10, .012, 'rule', 0, {}), (1.14, .20, 'fret', 30, dict(lw=.016)), (1.37, .012, 'rule', 0, {}), (1.44, .86, 'scroll', 6, dict(lw=.020, seed=9)), (2.34, .014, 'rule', 0, {}),
                                             (2.40, .34, 'lappets', 22, dict(lw=.014)), (2.78, .5, 'solid', 0, dict(a=.9))], 4, crack_seed=2.)
body = shell('body', OUT, INN, SEG, m_red, m_in, m_brk, None, wb, smooth_n=(44, 26)); uv_mul(body, 'paint', 1, 1 / Lb)
# the chest: a breach with what is left of the wall standing in it; a crater burnt through the shoulder
boolean(body, stamp('maw', jag(.70, .56, 15, 11, long=.66, lop=.17, cz=-.03, side=.25), -1.9, -.30, m_brk))
cr = surf(1.15, 0, .74); c = blob('c', .25, 3, .3, 4., 8, loc=tuple(cr), scale=(1, 1, .9)); c.data.materials.append(m_brk); boolean(body, c)
for a, z, r, sd in ((-.25, .86, .10, 3), (.62, -.62, .12, 4), (-1.5, -.2, .14, 6), (.2, -.78, .09, 7)):
    c = blob('c', r, 2, .4, 9., sd, loc=tuple(surf(a, 0, z, .02))); c.data.materials.append(m_brk); boolean(body, c)
# let-in pieces of other pots, each with a gold seam
PATCH = [(-.95, .30, [(-.44, .50), (-.10, .70), (.30, .62), (.52, .30), (.58, -.12), (.30, -.42), (-.12, -.50), (-.50, -.22), (-.60, .16)], None),
         (.92, -.42, [(-.30, .26), (.10, .34), (.40, .12), (.34, -.22), (.02, -.36), (-.34, -.20)], m_iron)]
pieces = []; seams = []
for phi, cz, poly, mat in PATCH:
    R = random.Random(int(phi * 100)); ring = []
    for i, (u, z) in enumerate(poly):                                              # break lines are nearly straight with a kink or two
        u2, z2 = poly[(i + 1) % len(poly)]; ring.append((u, z + cz)); t = R.uniform(.35, .65); nx, nz = z2 - z, u - u2; k = R.uniform(-.06, .06); ring.append((u + (u2 - u) * t + nx * k, z + cz + (z2 - z) * t + nz * k))
    def cutter():
        s = stamp('p', ring, -2.2, -.25, m_cut); s.rotation_euler = (0, 0, phi); apply_xf(s); return s
    pc = dup(body, 'piece'); boolean(pc, cutter(), 'INTERSECT'); boolean(body, cutter()); drop(pc, m_cut); drop(body, m_cut)
    pc.data.materials[0] = mat or m_patch; pieces.append(pc)
    line = []
    for i in range(len(ring)):
        a, b = ring[i], ring[(i + 1) % len(ring)]
        for t in np.linspace(0, 1, 5, endpoint=False): line.append((*surf(phi, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, .004), .016 * R.uniform(.8, 1.25)))
    line.append(line[0]); line.append(line[1]); s = tube('seam', line, seg=5, sub=len(line) * 2, flat=.7); s.data.materials.append(m_gold); seams.append(s)
heart = blob('heart', .30, 3, .16, 2.4, 3, loc=(0, -.42, -.06)); heart.data.materials.append(m_lava)
drips = []                                                                         # the fire runs out over the lip of the breach and down the belly
for x, L in ((-.36, .34), (-.10, .52), (.14, .28), (.33, .40), (.50, .18)):
    z0 = -.03 - .56 * math.sqrt(max(0., 1 - (x / .70) ** 2)) + .06; pts = [(x * .9, -.66, z0 + .05, .055)]
    for t in np.linspace(0, 1, 6):
        z = z0 - L * t; r = Rz(z) * wb(math.atan2(x, 1.), z) + .014; pts.append((x, -math.sqrt(max(.01, r * r - x * x)), z, .05 * (1 - .5 * t) + (.032 if t == 1 else 0.)))
    d = tube('drip', pts, seg=7, sub=16, flat=.6); d.data.materials.append(m_lava); drips.append(d)
coal = ember(.20, 5, tuple(cr * .86))
body = join([body] + pieces + seams + drips + [heart, coal], 'body'); cleanup(body, 2e-4)
def soot(p, n):
    if n.x * p.x + n.y * p.y < 0: return 0.
    k = max(0., 1 - math.hypot(p.x / .95, (p.z - .30) / .85)) * 1.25 if p.y < -.2 else 0.
    return min(1., max(k, max(0., 1 - (p - cr - Vector((0, 0, .22))).length / .5) * 1.1, (p.z - .98) / .2))
attrs(body, glaze=lambda p, n: (p.z + .93 + .03 * math.sin(math.atan2(p.x, p.y) * 5)) / .05, soot=soot,
      hot=lambda p, n: max(max(0., 1 - math.hypot(p.x, p.y + .25, p.z + .06) / 1.15) ** 1.5 if (n.x * p.x + n.y * p.y + n.z * p.z) < 0 else 0., max(0., 1 - (p - cr * .9).length / .34)))
C.part('body', body)

# ------------------------------------------------------------------ neck: snapped, burning
NO = [(.40, 0), (.36, .16), (.31, .42), (.33, .60), (.44, .72), (.47, .78)]; NI = [(.40, .78), (.34, .70), (.25, .58), (.23, .40), (.28, .14), (.31, 0)]
neck = shell('neck', NO, NI, 36, m_red, m_in, m_brk, tooth_row(36, 8, .05, .40, 53), lambda a, z: 1 + .03 * math.sin(a * 2 + 2), smooth_n=(18, 12))
c = blob('c', .26, 3, .3, 4., 12, loc=(-.30, -.34, .80), scale=(1, 1, 1.2)); c.data.materials.append(m_brk); boolean(neck, c)                    # a bite out of the lip
fl = blob('fire', .26, 2, .2, 4., 5, loc=(0, 0, .46), scale=(1, 1, .35)); fl.data.materials.append(m_lava); neck = join([neck, fl], 'neck')
attrs(neck, soot=lambda p, n: max(0., (p.z - .45) / .3) * (1. if n.x * p.x + n.y * p.y > 0 else 0.), hot=lambda p, n: max(0., 1 - abs(p.z - .46) / .45) if n.x * p.x + n.y * p.y < 0 else 0.)
C.part('neck', neck)

# ------------------------------------------------------------------ handles, arms
m_arm = bw('g_arm', TAU * .40, 1.6, [(.10, .16, 'solid', 0, dict(a=.9)), (.30, .010, 'rule', 0, {}), (.36, .20, 'lappets', 9, dict(lw=.011)), (.62, .010, 'rule', 0, {}), (.68, .46, 'scroll', 2, dict(lw=.014, seed=3)),
                                    (1.18, .010, 'rule', 0, {}), (1.22, .14, 'fret', 14, dict(lw=.010)), (1.40, .3, 'solid', 0, dict(a=.9))], 8, crack_seed=7.)
UP = [(0, -.82), (.17, -.82), (.205, -.79), (.19, -.74), (.24, -.60), (.36, -.40), (.43, -.24), (.40, -.10), (.27, -.03), (.20, .0), (.0, .03)]
FO = [(0, -.86), (.22, -.86), (.28, -.83), (.41, -.75), (.47, -.60), (.45, -.42), (.34, -.22), (.25, -.10), (.235, -.04), (.27, .0), (0, .03)]
CAP = [(.40, -.05), (.455, -.04), (.46, .02), (.39, .19), (.20, .30), (.07, .325), (.0, .33)]
for s in (-1, 1):
    n = 'L' if s < 0 else 'R'; ma = m_red if s < 0 else m_arm; mf = m_arm if s < 0 else m_red; R = random.Random(60 + s)
    h = tube('h', [(0, 0, 0, .12), (s * .36, 0, .22, .125), (s * .68, 0, .06, .12), (s * .66, 0, -.36, .115), (s * .42, 0, -.58, .12)], seg=14, sub=30, flat=.8, shape=strap); h.data.materials.append(m_red)
    attrs(h, soot=lambda p, n: 0.); C.part('handle' + n, h)
    wob = lambda a, z, t: 1 + .025 * math.sin(a * 2 + s)
    up = lathe('up', UP, 28, smooth_n=28, wob=wob); up.data.materials.append(ma); uv_mul(up, 'paint', 1, 1 / 1.6)
    c = blob('c', .13, 2, .4, 7., 20 + s, loc=(s * .34, -.22, -.34)); c.data.materials.append(m_brk); boolean(up, c)
    cap = lathe('cap', CAP, 26, smooth_n=16, wob=wob); cap.data.materials.append(m_arm if s < 0 else m_iron); uv_mul(cap, 'paint', 1, 1 / .9); move(cap, (0, 0, .10))
    c = blob('c', .15, 2, .4, 6., 31 + s, loc=(s * .40, -.2, .10)); c.data.materials.append(m_brk); boolean(cap, c)
    arm = join([up, cap, ember(.27, 40 + s)], 'arm')
    attrs(arm, glaze=lambda p, n: (p.z + .76) / .04, soot=lambda p, n: max(0., 1 - abs(p.z - .02) / .10) * .8); C.part('arm' + n, arm)
    fo = lathe('fo', FO, 28, smooth_n=28, wob=wob); fo.data.materials.append(mf); uv_mul(fo, 'paint', 1, 1 / 1.6)
    c = blob('c', .12, 2, .4, 7., 50 + s, loc=(-s * .38, -.26, -.62)); c.data.materials.append(m_brk); boolean(fo, c)
    fore = join([fo, ember(.23, 44 + s)], 'fore'); attrs(fore, glaze=lambda p, n: (-p.z - .03) / .03 - max(0., (-p.z - .80) / .02), soot=lambda p, n: max(0., 1 - abs(p.z) / .12) * .8); C.part('fore' + n, fore)
    # the fist: an iron-glazed mortar gripped by four fingers and a thumb of wall sherd
    fb = lathe('fb', [(0, -.64), (.23, -.64), (.32, -.585), (.385, -.40), (.375, -.20), (.30, -.06), (.22, .0), (0, .02)], 24, smooth_n=22, wob=wob); fb.data.materials.append(m_iron)
    bits = [fb, ember(.22, 48 + s, (0, 0, .02))]
    for k in range(4):
        x = (k - 1.5) * .185; L = R.uniform(.9, 1.08)
        f = sherd('f', [(x, -.16, -.03), (x * 1.04, -.43, -.16 * L), (x * 1.02, -.47, -.42 * L), (x * .96, -.30, -.64 * L)], .19, .06, .55, 70 + k + s, nu=4, nv=9, mats_idx=(0, 1, 2), out=(0, -1, .3))
        f.data.materials.append(m_red); f.data.materials.append(m_in); f.data.materials.append(m_brk); bits.append(f)
    t = sherd('t', [(-s * .22, -.10, -.06), (-s * .44, -.24, -.24), (-s * .40, -.40, -.48)], .20, .06, .5, 80 + s, nu=4, nv=8, mats_idx=(0, 1, 2), out=(-s, -.4, .2))
    t.data.materials.append(m_red); t.data.materials.append(m_in); t.data.materials.append(m_brk); bits.append(t)
    fist = join(bits, 'fist'); attrs(fist, glaze=lambda p, n: (p.z + .55) / .05, soot=lambda p, n: max(0., (p.z + .12) / .12) * .7); C.part('fist' + n, fist)
    # legs: a stack of fireclay saggars; feet: a great bowl turned over, sea-stained
    lg = lathe('lg', [(0, -.56), (.33, -.56), (.36, -.53), (.355, -.33), (.375, -.31), (.375, -.27), (.34, -.26), (.335, -.05), (.36, -.03), (.36, .0), (.30, .02), (0, .04)], 22, smooth_n=0, wob=lambda a, z, t: 1 + .02 * math.sin(a * 2 + z * 9 + s))
    lg.data.materials.append(m_iron); leg = join([lg, ember(.25, 90 + s, (0, 0, .03))], 'leg')
    attrs(leg, glaze=lambda p, n: -1., soot=lambda p, n: max(0., (p.z + .10) / .1) * .7, moss=lambda p, n: (-.35 - p.z) / .3); C.part('leg' + n, leg)
    ft = lathe('ft', [(0, -.56), (.42, -.56), (.455, -.545), (.45, -.49), (.40, -.36), (.31, -.20), (.21, -.10), (.19, -.03), (.215, .0), (.0, .02)], 26, smooth_n=24, wob=wob); ft.data.materials.append(m_red); ft.data.materials.append(m_brk)
    for a, r, sd in ((s * .5, .12, 3), (s * -2.2, .09, 5)):
        c = blob('c', r, 2, .4, 8., 95 + sd + s, loc=(math.sin(a) * .43, -math.cos(a) * .43, -.52)); c.data.materials.append(m_brk); boolean(ft, c)
    attrs(ft, glaze=lambda p, n: (p.z + .50) / .03, moss=lambda p, n: (-.30 - p.z) / .3); C.part('foot' + n, ft)
for o in C.objs():
    smooth(o, math.radians(46))
    for sl in o.material_slots:                                       # a cutter's marker left on a part with no faces to show for it: bake it as broken ware
        if sl.material == m_cut: sl.material = m_brk

def preview(C):
    studio(); frame(C.objs(), 20, 8, lens=50); render(TMP + '/giant_a.png', 24 if LOOK else 48)
if LOOK: C.B.neutral(); print('tris', sum(tris(o) for o in C.objs()), {o.name: tris(o) for o in C.objs()}); preview(C)
else: C.finish(SHIP, m_brk, preview=preview, ktx=True)
