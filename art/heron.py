"""The heron: a tall bottle-bird in white porcelain painted with manganese purple feathers, its head, beak and legs dipped in aubergine glaze.
Wings are two sherds of a great dish; the beak is a pair of blades."""
import sys; sys.path.insert(0, '/home/claude/kiln/art')
from creature import *
import paint as brush

reset(48); C = Creature('heron', 1024); U = C.B.util
MN = (1.7, 4.4, 1.3)                                                     # manganese under the glaze: purple-brown
Lb = 1.62
img = brush.to_image('heron_p', brush.strip(1024, TAU * .33, [(.16, .40, 'scales', 9, dict(rows=3, lw=.014)), (.60, .012, 'rule', 0, {}), (.66, .40, 'scales', 11, dict(rows=3, lw=.012)), (1.10, .012, 'rule', 0, {}),
                                                              (1.15, .22, 'lappets', 12, dict(lw=.010)), (1.42, .14, 'solid', 0, dict(a=.8))], Lb, seed=3).density())
wimg = brush.to_image('heron_w', brush.strip(1024, 1.5, [(.04, .05, 'solid', 0, dict(a=.75)), (.12, 1.0, 'scales', 7, dict(rows=6, lw=.014)), (1.14, .012, 'rule', 0, {})], 1.2, seed=5).density())
white = dict(body=(.60, .55, .50), glaze=(.80, .80, .77), glaze_attr='glaze', soot_attr='soot', drip=.03, craze=52., craze_stain=.5, wear=.6, grime=.5, rings=0., gloss=.07, crack=6., paint_k=MN)
m_out = mats.ceramic('heron_out', U, paint=img, hot_attr=None, crack_seed=4., **white)
m_wing = mats.ceramic('heron_wing', U, paint=wimg, hot_attr=None, crack_seed=6., **white)
m_dark = mats.ceramic('heron_dark', U, body=(.60, .55, .50), glaze=(.115, .028, .13), glaze_thin=(.52, .36, .46), glaze_deep=(.03, .008, .045), glaze_attr='glaze', soot_attr='soot', hot_attr=None, drip=.05, craze=0., craze_stain=0.,
                      wear=.8, grime=.35, rings=120., gloss=.055, crack=6., crack_seed=2.)
m_in = mats.ceramic('heron_in', U, body=(.10, .07, .06), glaze_attr=None, glazed=0., rings=90., grime=.6, hot_attr='hot', skin=0.)
m_brk = mats.ceramic('heron_break', U, body=(.66, .61, .55), glaze_attr=None, glazed=0., rings=0., grime=.25, hot_attr='hot', skin=0., speck=1.)
m_lava = mats.lava('heron_lava', U, crust=.7, scale=.30); m_ember = mats.lava('heron_ember', U, crust=1.05, scale=.17, gain=.75)
def attrs(o, glaze=lambda p, n: 1., soot=lambda p, n: 0., hot=lambda p, n: 0.):
    paint(o, 'glaze', glaze); paint(o, 'soot', soot); paint(o, 'hot', hot); return o

# ---- body: a gourd bottle, neck end raised, the tail a taper
SEG = 44; wb = lambda a, z: 1 + .02 * math.sin(a * 2 + .4) + .01 * math.sin(a * 5 + z * 9) - .10 * max(0., math.cos(a)) * math.exp(-((z + .35) / .3) ** 2)
body = shell('body', [(0, -.78), (.04, -.775), (.10, -.66), (.20, -.45), (.30, -.20), (.33, .0), (.30, .20), (.22, .38), (.145, .49), (.132, .525), (.150, .55)],
             [(.118, .55), (.112, .50), (.19, .37), (.27, .20), (.30, .0), (.27, -.20), (.17, -.44), (.0, -.62)], SEG, m_out, m_in, m_brk, None, wb, smooth_n=(24, 14)); uv_mul(body, 'paint', 1, 1 / Lb)
core = blob('core', .15, 2, .2, 6., 3, loc=(0, 0, .0)); core.data.materials.append(m_lava)
gash = blob('c', .12, 3, .4, 7., 12, loc=(-.02, -.31, -.05), scale=(1.3, 1, 1.5)); gash.data.materials.append(m_brk); boolean(body, gash)            # the breast broken open
body = join([body, core], 'body'); xf(body, rot=(math.radians(60), 0, 0)); apply_xf(body)
attrs(body, soot=lambda p, n: max(0., 1 - math.hypot(p.x + .02, p.y + .22, p.z + .29) / .22) * .9, hot=lambda p, n: max(0., 1 - math.hypot(p.x, p.y, p.z) / .30) ** 1.2)
C.part('body', body)

# ---- wings: sherds of a great dish, painted in feathers
for nm, sx in (('wingL', -1), ('wingR', 1)):
    w = sherd('w', [(sx * .0, -.27, .21), (sx * .09, .0, -.08), (sx * .10, .36, -.50), (sx * .03, .72, -.88)], .58, .022, .55, 20 + sx, nu=7, nv=16, mats_idx=(0, 1, 2), out=(sx, 0, .15))
    w.data.materials.append(m_wing); w.data.materials.append(m_in); w.data.materials.append(m_brk); uv_planar(w, 'paint', lambda p: ((p.z + 1.0) / 1.5, (p.y + .35) / 1.2))
    attrs(w, glaze=lambda p, n: n.x * sx * 3 + .3, soot=lambda p, n: max(0., 1 - math.hypot(p.y, p.z) / .2) * .5, hot=lambda p, n: 0.); C.part(nm, w)

# ---- neck: an S of collars
neck = tube('neck', [(0, .07, -.14, .112), (0, .10, .12, .088), (0, .06, .42, .066), (0, -.08, .74, .055), (0, -.14, .98, .050), (0, -.13, 1.12, .052)], seg=14, sub=34, shape=lambda a, t: 1 + .14 * abs(math.sin(t * math.pi * 7)) ** .7)
neck.data.materials.append(m_dark); attrs(neck, glaze=lambda p, n: (p.z - .16 + .03 * math.sin(math.atan2(p.x, p.y) * 4)) / .04); C.part('neck', neck)

# ---- head: a small jar, a crest, and the upper blade of the beak
skull = lathe('skull', [(.0, -.115), (.05, -.11), (.092, -.06), (.105, .0), (.09, .07), (.055, .11), (.0, .125)], 20, smooth_n=14, close_bottom=True, close_top=True); xf(skull, rot=(math.pi / 2, 0, 0)); apply_xf(skull)
skull.data.materials.append(m_dark); skull.data.materials.append(m_brk)
for sx in (-1, 1):
    c = blob('c', .034, 2, .3, 16., 30 + sx, loc=(sx * .075, -.045, .045), scale=(1, 1.4, .8)); c.data.materials.append(m_lava); boolean(skull, c)
upper = sherd('ub', [(0, -.06, .035), (0, -.30, .03), (0, -.52, .0), (0, -.66, -.035)], .085, .016, .9, 41, nu=4, nv=12, mats_idx=(0, 1, 1), out=(0, -.05, 1)); upper.data.materials.append(m_dark); upper.data.materials.append(m_brk)
crest = sherd('crest', [(0, .06, .06), (0, .17, .13), (0, .26, .17), (0, .33, .19)], .07, .012, .6, 43, nu=3, nv=8, mats_idx=(0, 1, 1), out=(0, .3, 1)); crest.data.materials.append(m_dark); crest.data.materials.append(m_brk)
head = join([skull, upper, crest], 'head'); attrs(head, hot=lambda p, n: max(0., 1 - math.hypot(abs(p.x) - .075, p.y + .045, p.z - .045) / .05)); C.part('head', head)
jaw = sherd('jaw', [(0, .05, -.02), (0, -.16, -.03), (0, -.34, -.02), (0, -.46, .0)], .07, .014, .9, 45, nu=4, nv=10, mats_idx=(0, 1, 1), out=(0, .05, -1)); jaw.data.materials.append(m_dark); jaw.data.materials.append(m_brk)
attrs(jaw); C.part('jaw', jaw)

# ---- legs: long pulled rods, a coal at the knee, three claws
for nm, sn, sx in (('legL', 'shinL', -1), ('legR', 'shinR', 1)):
    kn = C.world[sn] - C.world[nm]; g = C.world[sn].z
    th = tube('th', [(0, 0, .08, .050), (0, 0, 0, .046), (0, kn.y * .5, kn.z * .5, .034), (0, kn.y, kn.z, .030)], seg=10, sub=12, flat=.8, shape=strap); th.data.materials.append(m_dark)
    attrs(th, glaze=lambda p, n: (-.10 - p.z + .03 * math.sin(p.x * 60)) / .04); C.part(nm, th)
    sh = tube('sh', [(0, 0, .0, .030), (0, .03, -g * .5, .024), (0, .0, -g + .03, .024)], seg=8, sub=10); sh.data.materials.append(m_dark)
    toes = []
    for k, (ax, ln) in enumerate(((-.55, .22), (.0, .25), (.55, .22), (math.pi, .13))):
        t = tube('toe', [(0, 0, -g + .035, .022), (-math.sin(ax) * ln * .6, -math.cos(ax) * ln * .6, -g + .03, .017), (-math.sin(ax) * ln, -math.cos(ax) * ln, -g + .006, .006)], seg=6, sub=5); t.data.materials.append(m_dark); toes.append(t)
    e = blob('e', .040, 2, .22, 16., 3 + sx); smooth(e); e.data.materials.append(m_ember)
    sh = join([sh, e] + toes, 'sh'); attrs(sh, soot=lambda p, n: max(0., 1 - math.hypot(p.y, p.z) / .07) * .9); C.part(sn, sh)
for o in C.objs(): smooth(o, math.radians(46))

def preview(C):
    C.parts['jaw'].rotation_euler = (.25, 0, 0)
    studio(); frame(C.objs(), 40, 8, lens=50); render('/home/claude/art/tmp/heron_a.png', 24 if '--look' in sys.argv else 48)
if '--look' in sys.argv: C.B.neutral(); preview(C)
else: C.finish('/home/claude/kiln/assets/h', m_brk, preview=preview, ktx=True)
