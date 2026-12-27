"""The bull: a storage jar the size of a cart. White ware crazed all over, cobalt glaze tipped over its shoulders and run down its sides,
gold in the old breaks (after the concept sheet, round 2). A breach is stove through its front with the kiln still burning inside and running
out over the lip. Its horns are the jar's own lifting handles, one snapped; it walks on four banded props."""
import sys; sys.path.insert(0, '/home/claude/kiln/art')
from creature import *

reset(48); C = Creature('bull', 2048 if '--final' in sys.argv else 1024); U = C.B.util
gz = dict(body=(.60, .54, .47), glaze=(.80, .79, .74), glaze_attr='glaze', soot_attr='soot', drip=.05, drip_scale=8., craze=24., craze_stain=.8, craze_cover=.12, craze_w=.04, wear=.8, grime=.6,
          rings=0., gloss=.06, gold_attr='gold', crack=2.6, speck=.6, scale=2., pour_attr='pour', pour_k=(5.4, 4.0, 1.55), pour_drip=.06)
m_out = mats.ceramic('bull_out', U, hot_attr=None, crack_seed=3., **gz)
m_in = mats.ceramic('bull_in', U, body=(.09, .065, .055), glaze_attr=None, glazed=0., rings=40., grime=.6, hot_attr='hot', skin=0., scale=2.)
m_brk = mats.ceramic('bull_break', U, body=(.66, .60, .52), glaze_attr=None, glazed=0., rings=0., grime=.25, hot_attr='hot', skin=0., speck=1., scale=2.)
m_lava = mats.lava('bull_lava', U, crust=.6, scale=.8); m_ember = mats.lava('bull_ember', U, crust=1.0, scale=.35, gain=.8)
def attrs(o, glaze=lambda p, n: 1., soot=lambda p, n: 0., hot=lambda p, n: 0., gold=lambda p, n: 0., pour=lambda p, n: -1.):
    paint(o, 'glaze', glaze); paint(o, 'soot', soot); paint(o, 'hot', hot); paint(o, 'gold', gold); paint(o, 'pour', pour); return o

SQ = 1.12; SEG = 72
wb = lambda a, z: 1 + .018 * math.sin(a * 2 + 1.3) + .008 * math.sin(a * 5 + z * 4)
OUT = [(0, -.92), (.36, -.90), (.72, -.72), (.98, -.32), (1.04, .08), (.92, .48), (.62, .78), (.42, .86), (.40, .92), (.44, .96)]; PO = catmull(OUT, 80)
def Rz(z): return float(np.interp(z, PO[:, 1], PO[:, 0]))
body = shell('body', OUT, [(.33, .96), (.31, .86), (.55, .74), (.84, .46), (.96, .08), (.90, -.30), (.66, -.66), (.34, -.82), (0, -.84)],
             SEG, m_out, m_in, m_brk, None, wb, smooth_n=(34, 22))
boolean(body, stamp('maw', jag(.72, .42, 13, 5, long=.74, lop=.2, cz=-.17, side=.2), -1.6, -.30, m_brk))        # the breach: what is left of the wall stands in it like teeth
core = blob('core', .62, 3, .15, 2., 3, loc=(0, -.05, -.22), scale=(1, 1, .8)); core.data.materials.append(m_lava)
def Rp(a, y, k=1.03): r = math.sqrt(max(.1, 1 - ((y - .06) / 1.02) ** 2)) * k; return Vector((math.sin(a) * r, -math.cos(a) * r, y))
eyes = []
for sx, ey, er in ((-1, .43, .058), (1, .40, .074)):                               # no face: two kiln spy-holes, one knocked wider
    P = Rp(sx * .40, ey, 1.0); q = Vector((P.x, P.y, P.z - .06)).normalized().to_track_quat('Z', 'Y')
    h = blob('h', er, 2, .12, 9., 5 + sx, scale=(1, 1, 5)); h.rotation_euler = q.to_euler(); h.location = P; apply_xf(h); h.data.materials.append(m_brk); boolean(body, h)
xf(body, scale=(1, SQ, 1)); apply_xf(body)
# the fire runs out over the lip and down the belly
drips = []
for x, L, sd in ((-.33, .26, 1), (-.04, .36, 2), (.20, .20, 3), (.43, .13, 4)):
    z0 = -.17 - .42 * math.sqrt(max(0., 1 - (x / .72) ** 2)) + .05; pts = [(x * .9, -.62 * SQ, z0 + .04, .05)]
    for t in np.linspace(0, 1, 6):
        z = z0 - L * t; r = Rz(z) * wb(0, z) + .012; y = -math.sqrt(max(.01, r * r - x * x)) * SQ; pts.append((x, y, z, .045 * (1 - .5 * t) + (.03 if t == 1 else 0.)))
    d = tube('drip', pts, seg=7, sub=16, flat=.6); d.data.materials.append(m_lava); drips.append(d)
body = join([body, core] + drips, 'body')
def soot(p, n):
    if p.y > -.2: return 0.
    k = max(0., 1 - math.hypot(p.x / .95, (p.z + .10) / .62)) * 1.3
    for sx, ey in ((-1, .43), (1, .40)): k = max(k, max(0., 1 - math.hypot((p.x - sx * .37) / .14, (p.z - ey - .16) / .30)) * (1. if p.z > ey - .04 else 0.))
    return min(1., k)
attrs(body, glaze=lambda p, n: (p.z + .80) / .05, soot=soot, pour=lambda p, n: (p.z - .34 + .07 * math.sin(math.atan2(p.x, p.y) * 3 + 1.)) / .30,
      hot=lambda p, n: (max(0., 1 - math.hypot(p.x, p.y + .05, p.z + .22) / 1.05) ** 1.4 if (n.x * p.x + n.y * p.y + n.z * (p.z + .1)) < 0 else 0.), gold=lambda p, n: 1. if math.sin(math.atan2(p.x, p.y) * 2 + p.z * 2.2 + 1) > .3 else 0.)
C.part('body', body)

lid = lathe('lid', [(.0, -.02), (.30, -.02), (.42, 0), (.43, .035), (.34, .075), (.17, .10), (.085, .12), (.075, .15), (.125, .19), (.115, .215), (0, .225)], 28, smooth_n=26); lid.data.materials.append(m_out); lid.data.materials.append(m_brk)
c = blob('c', .12, 2, .4, 6., 9, loc=(.36, .14, .04)); c.data.materials.append(m_brk); boolean(lid, c); attrs(lid, gold=lambda p, n: 1., pour=lambda p, n: 1.); C.part('lid', lid)

for nm, sx in (('hornL', -1), ('hornR', 1)):
    h = tube('horn', [(0, 0, 0, .135), (sx * .32, -.16, .10, .135), (sx * .52, -.34, .38, .12), (sx * .50, -.46, .72, .085), (sx * .36, -.52, 1.0, .022)], seg=14, sub=30, flat=.85, shape=strap); h.data.materials.append(m_out); h.data.materials.append(m_brk)
    if sx < 0: c = blob('c', .16, 2, .4, 5., 12, loc=(-.40, -.52, .92)); c.data.materials.append(m_brk); boolean(h, c)                 # one horn snapped short
    e = blob('e', .16, 2, .22, 5., 14 + sx); smooth(e); e.data.materials.append(m_ember); h = join([h, e], 'horn')
    attrs(h, glaze=lambda p, n: 1., soot=lambda p, n: max(0., 1 - p.length / .26) * .9, gold=lambda p, n: 1., pour=lambda p, n: (.42 - p.z) / .10); C.part(nm, h)   # blue at the root, bare white horn above

for i in range(4):
    g = C.world['foot%d' % i].z; L = C.world['leg%d' % i].z - g
    leg = lathe('leg', [(.0, -L - .02), (.17, -L - .02), (.19, -L + .03), (.175, -L * .62), (.215, -L * .52), (.20, -L * .44), (.235, -L * .14), (.285, -.05), (.25, .04), (.0, .08)], 18, smooth_n=22); leg.data.materials.append(m_out)
    e = blob('e', .20, 2, .2, 5., i); smooth(e); e.data.materials.append(m_ember); move(e, (0, 0, .06)); leg = join([leg, e], 'leg')
    attrs(leg, glaze=lambda p, n: 1., gold=lambda p, n: 1., pour=lambda p, n: math.sin((p.z + .02) * 21.) * 1.3 - .45, soot=lambda p, n: max(0., (p.z + .05) / .1) * .8); C.part('leg%d' % i, leg)
    ft = lathe('foot', [(.0, -g), (.27, -g), (.33, -g + .025), (.325, -g + .07), (.24, -g + .16), (.19, -g * .45), (.205, -g * .36), (.18, -.07), (.215, .0), (.0, .05)], 18, smooth_n=22); ft.data.materials.append(m_out); ft.data.materials.append(m_brk)
    c = blob('c', .10, 2, .4, 8., 30 + i, loc=(.28 * (1 if i % 2 else -1), -.12, -g + .08)); c.data.materials.append(m_brk); boolean(ft, c)
    attrs(ft, glaze=lambda p, n: (p.z + g - .03) / .02, gold=lambda p, n: 1., pour=lambda p, n: (-p.z - g * .45) / .05); C.part('foot%d' % i, ft)
for o in C.objs(): smooth(o, math.radians(46))

def preview(C):
    studio(); frame(C.objs(), 22, 10, lens=50); render('/home/claude/art/tmp/bull_a.png', 24 if '--look' in sys.argv else 48)
if '--look' in sys.argv: C.B.neutral(); preview(C)
else: C.finish('/home/claude/kiln/assets/h', m_brk, preview=preview, ktx=True)
