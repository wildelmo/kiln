"""The hound: a wine ewer on four broken handles, its pouring lip a muzzle. White ware, crazed all over, with cobalt glaze
tipped along its back and run down its flanks; the old breaks are mended with gold. (After the concept sheet, round 2.)"""
import sys; sys.path.insert(0, '/home/claude/kiln/art')
from creature import *

FINAL = '--final' in sys.argv
reset(48); C = Creature('hound', 2048 if FINAL else 1024); U = C.B.util
CLAY = (.60, .54, .47)
gz = dict(body=CLAY, glaze=(.80, .79, .74), glaze_attr='glaze', soot_attr='soot', drip=.05, craze=27., craze_stain=.8, craze_cover=.12, craze_w=.045, wear=.8, grime=.6,
          rings=0., gloss=.06, gold_attr='gold', crack=5., speck=.6, pour_attr='pour', pour_k=(5.4, 4.0, 1.55), pour_drip=.06)
m_out = mats.ceramic('hound_out', U, hot_attr=None, crack_seed=3., **gz)
m_in = mats.ceramic('hound_in', U, body=(.09, .065, .055), glaze_attr=None, glazed=0., rings=90., grime=.6, hot_attr='hot', skin=0.)
m_brk = mats.ceramic('hound_break', U, body=(.66, .60, .52), glaze_attr=None, glazed=0., rings=0., grime=.25, hot_attr='hot', skin=0., speck=1.)
m_lava = mats.lava('hound_lava', U, crust=.7, scale=.30)
m_ember = mats.lava('hound_ember', U, crust=1.05, scale=.17, gain=.75)
def attrs(o, glaze=lambda p, n: 1., soot=lambda p, n: 0., hot=lambda p, n: 0., gold=lambda p, n: 0., pour=lambda p, n: -1.):
    paint(o, 'glaze', glaze); paint(o, 'soot', soot); paint(o, 'hot', hot); paint(o, 'gold', gold); paint(o, 'pour', pour); return o
def lay(o): xf(o, rot=(math.pi / 2, 0, 0)); apply_xf(o); return o      # a thrown form stood on its foot -> lying along the spine, mouth forward

# ---- body: the ewer, foot to the rear, deep in the chest, tucked at the waist
SEG = 48
def wob(a, z):
    belly = math.exp(-((z + .10) / .22) ** 2) * max(0., math.cos(a)) ** 2; spine = max(0., -math.cos(a)) ** 6
    return 1 - .24 * belly + .05 * spine * math.exp(-((z - .1) / .4) ** 2) + .02 * math.sin(a * 2 + z * 5) + .01 * math.sin(a * 5 + z * 13)
body = shell('body', [(0, -.60), (.09, -.61), (.118, -.57), (.20, -.48), (.232, -.36), (.222, -.16), (.235, .02), (.28, .20), (.30, .32), (.265, .46), (.18, .56), (.15, .61), (.168, .645)],
             [(.135, .645), (.13, .60), (.16, .54), (.24, .44), (.272, .32), (.255, .20), (.21, .02), (.197, -.16), (.205, -.36), (.175, -.46), (.0, -.54)], SEG, m_out, m_in, m_brk, None, wob, smooth_n=(26, 18))
core = blob('core', .15, 3, .2, 6., 3, loc=(0, 0, .26)); core.data.materials.append(m_lava)
gash = blob('c', .12, 3, .4, 7., 12, loc=(.27, .05, .27), scale=(1, 1.25, 1.5)); gash.data.materials.append(m_brk); boolean(body, gash)             # a flank stove in: the fire shows through its ribs
nick = blob('c', .07, 2, .4, 9., 14, loc=(-.20, .1, -.38)); nick.data.materials.append(m_brk); boolean(body, nick)
stubs = []
for sx in (-1, 1):                                                                                                                               # the ewer's two handles, snapped off at the shoulder
    h = tube('hs', [(sx * .13, .16, .50, .034), (sx * .17, .25, .47, .036), (sx * .20, .31, .38, .034)], seg=10, sub=6, flat=.7, shape=strap); h.data.materials.append(m_out); h.data.materials.append(m_brk)
    c = blob('c', .06, 2, .35, 10., 20 + sx, loc=(sx * .23, .34, .33)); c.data.materials.append(m_brk); boolean(h, c); stubs.append(h)
body = join([body, core] + stubs, 'body'); lay(body)
attrs(body, glaze=lambda p, n: (p.y - -.50) / -.06 if p.y > .40 else 1., soot=lambda p, n: max(0., 1 - math.hypot(p.x - .27, p.y + .27, p.z - .05) / .2) * .9,
      hot=lambda p, n: max(0., 1 - math.hypot(p.x, p.y + .26, p.z) / .30) ** 1.2, gold=lambda p, n: 1., pour=lambda p, n: (p.z - .10 + .04 * math.sin(p.y * 9)) / .14)
C.part('body', body)

# ---- neck: three collars thrown one inside the next
neck = tube('neck', [(0, .10, -.10, .150), (0, -.02, -.02, .142), (0, -.16, .09, .125), (0, -.31, .21, .108)], seg=16, sub=18, shape=lambda a, t: 1 + .13 * abs(math.sin(t * math.pi * 3)) ** .7 - .05 * t)
neck.data.materials.append(m_out); attrs(neck, soot=lambda p, n: .15, gold=lambda p, n: 1., pour=lambda p, n: math.sin(p.y * 62.) * 1.2 - .55); C.part('neck', neck)   # a blue band in the hollow of each collar

# ---- head: a pitcher on its side. The cranium is whole; the pouring lip is split into jaws
def fangs(n, seed, lo, hi, start):
    h = tooth_row(n, max(5, n // 3), lo, hi, seed); return [h[j] * (0 if j < start else min(1., (j - start + 1) / 3)) * (1.5 if j > n * .72 and j < n * .86 else 1.) for j in range(n)]
NS = 26
skull = shell('skull', [(0, -.15), (.07, -.15), (.13, -.12), (.168, -.04), (.178, .06), (.165, .17)], [(.150, .17), (.162, .06), (.152, -.03), (.115, -.10), (.0, -.125)], 24, m_out, m_in, m_brk, None,
              lambda a, z: 1 + .02 * math.sin(a * 2 + 1) - .10 * max(0., math.cos(a)) * (z > 0), smooth_n=(12, 9)); lay(skull)
up = half_shell('upper', [(.165, .12), (.160, .22), (.135, .38), (.112, .55), (.098, .70), (.094, .80), (.104, .875)], -1.95, 1.95, 18, fangs(NS, 5, .035, .075, 3), .016, smooth_n=NS,
                wob=lambda a, t: 1 - .16 * abs(math.sin(a)) ** 2 * min(1., t * 2.2))                                                           # a narrow muzzle, taller than it is wide
for o in (up,): o.data.materials.append(m_out); o.data.materials.append(m_in); o.data.materials.append(m_brk)
eyes = []
for sx in (-1, 1):                                                                                                                               # no eyes: two knocks in the brow with the fire behind them
    c = blob('c', .042, 2, .3, 14., 30 + sx, loc=(sx * .095, -.045, .125), scale=(1, 1.5, .8)); c.data.materials.append(m_brk); boolean(skull, c)
fire = blob('fire', .085, 2, .2, 9., 7, loc=(0, -.02, .03)); fire.data.materials.append(m_lava)
ears = []
for sx in (-1, 1):
    e = sherd('ear', [(sx * .085, .03, .10), (sx * .125, .10, .20), (sx * .15, .20, .30), (sx * .15, .30, .37)], .12, .014, .7, 40 + sx, nu=4, nv=8, mats_idx=(0, 0, 1), out=(sx, -.2, .35)); e.data.materials.append(m_out); e.data.materials.append(m_brk); ears.append(e)
head = join([skull, up, fire] + ears, 'head')
attrs(head, soot=lambda p, n: max(0., 1 - math.hypot(abs(p.x) - .095, p.y + .045, p.z - .125) / .09) * .9 + (.5 if n.z < -.3 and p.y < -.1 else 0.),
      hot=lambda p, n: max(0., 1 - math.hypot(p.x, p.y + .02, p.z - .03) / .17) ** 1.3 + (.35 * max(0., 1 - (-p.y - .1) / .5) if n.z < -.2 else 0.), gold=lambda p, n: 1.,
      pour=lambda p, n: (p.z - .095 - .05 * max(0., -p.y - .15)) / .05)
C.part('head', head)

jaw = half_shell('jaw', [(.02, -.02), (.09, -.01), (.128, .09), (.118, .26), (.098, .44), (.082, .60), (.074, .70), (.080, .765)], math.pi - 1.45, math.pi + 1.45, 14, fangs(NS, 11, .03, .065, 4), .015, smooth_n=NS,
                 wob=lambda a, t: 1 - .12 * abs(math.sin(a)) ** 2 * min(1., t * 2.2))
jaw.data.materials.append(m_out); jaw.data.materials.append(m_in); jaw.data.materials.append(m_brk); move(jaw, (0, 0, -.015))
dr = []
for x, y, L in ((-.045, -.58, .10), (.03, -.70, .16), (.06, -.42, .07)):                                                                        # the fire runs out between its teeth
    d = tube('drip', [(x, y, -.035, .012), (x, y - .004, -.05, .011), (x, y - .004, -.05 - L * .6, .007), (x, y - .004, -.05 - L, .013)], seg=6, sub=8); d.data.materials.append(m_lava); dr.append(d)
jaw = join([jaw] + dr, 'jaw')
attrs(jaw, soot=lambda p, n: .5 if n.z > .3 else 0., hot=lambda p, n: .3 * max(0., 1 - (-p.y) / .4) if n.z > .2 else 0.)
C.part('jaw', jaw)

# ---- tail: the ewer's spout
tail = tube('tail', [(0, -.04, -.05, .060), (0, .10, .15, .052), (0, .18, .37, .040), (0, .11, .57, .028), (0, .0, .63, .022)], seg=10, sub=16, cap=False); mod(tail, 'SOLIDIFY', thickness=.008, offset=-1.)
tail.data.materials.append(m_out); attrs(tail, soot=lambda p, n: max(0., (p.z - .5) / .1) * .7, pour=lambda p, n: (p.z - .30) / .07); C.part('tail', tail)

# ---- legs: a pulled handle for a thigh, a long sherd for a shin, a coal in each joint
for i in range(4):
    front = i < 2; sx = -1 if i % 2 == 0 else 1; R = random.Random(i * 5 + 2); kn = C.world['shin%d' % i] - C.world['leg%d' % i]
    th = tube('th', [(0, -kn.y * .25, .09, .050), (0, 0, .0, .062), (sx * .015, kn.y * .55, kn.z * .5, .054 + R.uniform(-.004, .004)), (0, kn.y, kn.z, .042)], seg=14, sub=10, flat=.72, shape=strap); th.data.materials.append(m_out); th.data.materials.append(m_brk)
    e = blob('e', .050, 2, .22, 16., i, loc=(0, 0, 0)); smooth(e); e.data.materials.append(m_ember); th = join([th, e], 'th')
    attrs(th, soot=lambda p, n: .8 * max(0., 1 - math.hypot(p.y, p.z) / .09) + .8 * max(0., 1 - math.hypot(p.y - kn.y, p.z - kn.z) / .07), gold=lambda p, n: 1., pour=lambda p, n: (p.z - kn.z * .30) / .05); C.part('leg%d' % i, th)
    gz_ = C.world['shin%d' % i].z; fw = -.07 if front else .10
    sh = sherd('sh', [(0, 0, .04), (0, fw, -gz_ * .45), (0, fw * .6, -gz_ * .8), (0, -.01 if front else .03, -gz_ + .004)], .115 + R.uniform(-.01, .015), .018, .5, i + 60, nu=5, nv=14, mats_idx=(0, 0, 1), out=(sx, 0, .1))
    sh.data.materials.append(m_out); sh.data.materials.append(m_brk)
    e = blob('e', .042, 2, .22, 16., i + 9); smooth(e); e.data.materials.append(m_ember); sh = join([sh, e], 'sh')
    attrs(sh, glaze=lambda p, n: n.x * sx * 2.4 - .2 + (p.z + gz_ * .55) * 3 + .25 * math.sin(p.y * 60 + i), soot=lambda p, n: max(0., 1 - math.hypot(p.y, p.z) / .08) * .9, gold=lambda p, n: 1., pour=lambda p, n: (-p.z - gz_ * .66) / .05); C.part('shin%d' % i, sh)
for o in C.objs(): smooth(o, math.radians(46))


def preview(C):
    C.parts['jaw'].rotation_euler = (.38, 0, 0)
    studio(); frame(C.objs(), 38, 12, lens=50); render('/home/claude/art/tmp/hound_a.png', 24 if '--look' in sys.argv else 48)
    if '--look' not in sys.argv: frame(C.objs(), -60, 22, lens=50); render('/home/claude/art/tmp/hound_b.png', 48)

if '--look' in sys.argv:        # shapes only: no bake
    C.B.neutral(); preview(C)
else: C.finish('/home/claude/kiln/assets/h', m_brk, preview=preview, ktx=True)
