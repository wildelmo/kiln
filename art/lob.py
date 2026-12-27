"""The lobber: a tripod mortar tipped back on stub legs, a pool of fire in its mouth. Rough red-brown stoneware, wood-fired:
the ash that fell on its shoulders melted to a yellow-green glass and ran down the bare clay in long tears."""
import sys; sys.path.insert(0, '/home/claude/kiln/art')
from creature import *

reset(48); C = Creature('lob', 1024); U = C.B.util
gz = dict(body=(.25, .13, .085), glaze=(.52, .44, .15), glaze_thin=(.44, .30, .12), glaze_deep=(.27, .31, .09), glaze_attr='glaze', soot_attr='soot', drip=.10, drip_scale=8., craze=34., craze_stain=.9, craze_cover=.12, craze_w=.045,
          wear=.8, grime=.6, rings=110., gloss=.08, crack=5., speck=1.)
m_out = mats.ceramic('lob_out', U, hot_attr=None, crack_seed=9., **gz)
m_in = mats.ceramic('lob_in', U, body=(.09, .07, .06), glaze_attr=None, glazed=0., rings=90., grime=.6, hot_attr='hot', skin=0.)
m_brk = mats.ceramic('lob_break', U, body=(.42, .36, .31), glaze_attr=None, glazed=0., rings=0., grime=.25, hot_attr='hot', skin=0., speck=1.)
m_lava = mats.lava('lob_lava', U, crust=.6, scale=.4); m_ember = mats.lava('lob_ember', U, crust=1.05, scale=.17, gain=.75)

SEG = 56; wb = lambda a, z: 1 + .03 * math.sin(a * 2 + 1.1) + .012 * math.sin(a * 5 + z * 9)
body = shell('body', [(0, -.40), (.28, -.40), (.36, -.36), (.46, -.24), (.505, 0), (.44, .24), (.335, .385), (.325, .43), (.375, .475), (.385, .505)], [(.315, .505), (.30, .46), (.27, .37), (.38, .22), (.44, 0), (.40, -.22), (.26, -.33), (0, -.35)], SEG, m_out, m_in, m_brk,
             tooth_row(SEG, 13, .05, .11, 12), wb, smooth_n=(24, 16))
pool = lathe('pool', catmull([(.285, .34), (.15, .365), (0, .37)], 6), 24); pool.data.materials.append(m_lava)
lugs = []
for sx in (-1, 1):                                                               # two lifting lugs, one of them gone
    h = tube('lug', [(sx * .44, 0, .22, .045), (sx * .60, 0, .26, .05), (sx * .63, 0, .08, .05), (sx * .50, 0, -.04, .045)], seg=12, sub=14, flat=1.3, shape=strap); h.data.materials.append(m_out); h.data.materials.append(m_brk)
    if sx < 0: c = blob('c', .13, 2, .35, 5., 5, loc=(-.66, 0, .10)); c.data.materials.append(m_brk); boolean(h, c)
    lugs.append(h)
dent = blob('c', .12, 3, .4, 6., 31, loc=(.30, -.36, -.10)); dent.data.materials.append(m_brk); boolean(body, dent)
body = join([body, pool] + lugs, 'body')
paint(body, 'glaze', lambda p, n: (p.z - .13 + .05 * math.sin(math.atan2(p.x, p.y) * 3)) / .17); paint(body, 'soot', lambda p, n: max(0., min(1., (p.z - .36) / .1)) * .9)
paint(body, 'hot', lambda p, n: max(0., min(1., 1 - (.37 - p.z) / .5)) ** 2 if math.hypot(p.x, p.y) < .45 and (n.z > .4 or n.x * p.x + n.y * p.y < 0) and p.z > -.36 else 0.)
xf(body, rot=(.55, 0, 0)); apply_xf(body); C.part('body', body)
for i in range(3):
    lp = C.world['leg%d' % i]; g = lp.z; out = Vector((lp.x, lp.y, 0)); out = out.normalized() if out.length > 1e-3 else Vector((0, 1, 0))
    t = tube('leg', [(-out.x * .05, -out.y * .05, .10, .105), (0, 0, 0, .10), (out.x * .05, out.y * .05, -g * .55, .085), (out.x * .07, out.y * .07, -g + .06, .075)], seg=12, sub=10, flat=.9); t.data.materials.append(m_out)
    pad = blob('pad', .105, 2, .15, 6., i, loc=(out.x * .08, out.y * .08, -g + .045), scale=(1.1, 1.1, .45)); smooth(pad); pad.data.materials.append(m_out)
    e = blob('e', .07, 2, .22, 12., i + 4, loc=(0, 0, .02)); smooth(e); e.data.materials.append(m_ember)
    t = join([t, pad, e], 'leg'); paint(t, 'glaze', lambda p, n: (p.z - .02) / .05); paint(t, 'soot', lambda p, n: max(0., 1 - abs(p.z) / .1) * .8); paint(t, 'hot', lambda p, n: 0.); C.part('leg%d' % i, t)
for o in C.objs(): smooth(o, math.radians(46))

def preview(C):
    studio(); frame(C.objs(), 28, 14, lens=50); render('/home/claude/art/tmp/lob_a.png', 24 if '--look' in sys.argv else 48)
if '--look' in sys.argv: C.B.neutral(); preview(C)
else: C.finish('/home/claude/kiln/assets/h', m_brk, preview=preview, ktx=True)
