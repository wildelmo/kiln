"""The lobber: a three-legged cauldron of the kind bronze founders made and potters copied, tipped back to throw. Iron-red stoneware, wood-fired:
the ash that settled on its lip melted to an olive glass and ran down the bare clay in long tears. Two ears stand on the rim, one broken off;
bites are gone from the lip; the fire sits low inside and lights only the throat."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature import *

reset(48); C = Creature('lob', 1024); U = C.B.util
gz = dict(body=(.135, .066, .045), glaze=(.42, .36, .13), glaze_thin=(.36, .22, .09), glaze_deep=(.15, .19, .065), glaze_attr='glaze', soot_attr='soot', drip=.16, drip_scale=7., craze=34., craze_stain=.9, craze_cover=.2, craze_w=.04,
          wear=.8, grime=.7, rings=110., gloss=.08, crack=5., speck=1.)
m_out = mats.ceramic('lob_out', U, hot_attr=None, crack_seed=9., **gz)
m_in = mats.ceramic('lob_in', U, body=(.07, .055, .05), glaze_attr=None, glazed=0., rings=90., grime=.7, hot_attr='hot', hot_gain=.55, skin=0.)
m_brk = mats.ceramic('lob_break', U, body=(.40, .33, .28), glaze_attr=None, glazed=0., rings=0., grime=.3, hot_attr=None, skin=0., speck=1.)
m_lava = mats.lava('lob_lava', U, crust=.6, scale=.4); m_ember = mats.lava('lob_ember', U, crust=1.05, scale=.17, gain=.75)

SEG = 64; POOL = .10; wb = lambda a, z: 1 + .022 * math.sin(a * 2 + 1.1) + .009 * math.sin(a * 5 + z * 9)
body = shell('body', [(0, -.40), (.22, -.40), (.33, -.37), (.43, -.27), (.475, -.10), (.472, .08), (.448, .24), (.432, .33), (.446, .375), (.498, .405), (.522, .438), (.512, .47)],
             [(.445, .47), (.405, .425), (.378, .33), (.40, .10), (.40, -.10), (.34, -.26), (.20, -.33), (0, -.35)], SEG, m_out, m_in, m_brk, None, wb, smooth_n=(28, 18))
pool = lathe('pool', catmull([(.405, POOL), (.2, POOL + .02), (0, POOL + .025)], 6), 28); pool.data.materials.append(m_lava)
extra = [pool]
for z, r in ((.215, .452), (-.13, .476)):                                        # two raised cordons, thumbed on like rope
    bd = lathe('band', [(r - .006, z - .024), (r + .016, z - .014), (r + .021, z), (r + .016, z + .014), (r - .006, z + .024)], SEG, wob=lambda a, zz, t: 1 + .010 * math.sin(a * 22)); bd.data.materials.append(m_out); extra.append(bd)
for k in range(9):                                                               # bosses under the lip
    a = k / 9 * TAU + .2; bo = blob('boss', .034, 2, .1, 6., k, loc=(math.sin(a) * .448, math.cos(a) * .448, .30), scale=(1, 1, 1)); smooth(bo); bo.data.materials.append(m_out); extra.append(bo)
for sx in (-1, 1):                                                               # ears standing on the rim; the left one snapped at the root
    h = tube('ear', [(sx * .478, -.115, .40, .040), (sx * .487, -.118, .56, .042), (sx * .490, -.06, .665, .042), (sx * .490, .06, .665, .042), (sx * .487, .118, .56, .042), (sx * .478, .115, .40, .040)], seg=12, sub=22, flat=.72, shape=strap); h.data.materials.append(m_out); h.data.materials.append(m_brk)
    if sx < 0: c = blob('c', .15, 2, .35, 5., 5, loc=(-.50, .03, .66), scale=(1, 1.25, 1)); c.data.materials.append(m_brk); boolean(h, c)
    extra.append(h)
for (ang, rr, sd) in ((.55, .17, 31), (3.5, .13, 32), (5.1, .10, 33)):             # bites out of the lip
    c = blob('c', rr, 3, .4, 6., sd, loc=(math.sin(ang) * .50, math.cos(ang) * .50, .47)); c.data.materials.append(m_brk); boolean(body, c)
dent = blob('c', .12, 3, .4, 6., 31, loc=(.30, -.36, -.14)); dent.data.materials.append(m_brk); boolean(body, dent)
body = join([body] + extra, 'body')
paint(body, 'glaze', lambda p, n: (p.z - .24 + .07 * math.sin(math.atan2(p.x, p.y) * 3) + .04 * math.sin(math.atan2(p.x, p.y) * 7 + 1.)) / .12)
paint(body, 'soot', lambda p, n: max(0., min(1., (p.z - .30) / .14)) * .95)
paint(body, 'hot', lambda p, n: max(0., min(1., 1 - (p.z - POOL) / .24)) ** 1.6 if math.hypot(p.x, p.y) < .43 and n.x * p.x + n.y * p.y < 0 and p.z > POOL - .02 else 0.)
xf(body, rot=(.55, 0, 0)); apply_xf(body); C.part('body', body)
for i in range(3):
    lp = C.world['leg%d' % i]; g = lp.z; out = Vector((lp.x, lp.y, 0)); out = out.normalized() if out.length > 1e-3 else Vector((0, 1, 0))
    t = tube('leg', [(-out.x * .05, -out.y * .05, .10, .105), (0, 0, 0, .10), (out.x * .05, out.y * .05, -g * .55, .085), (out.x * .07, out.y * .07, -g + .06, .075)], seg=12, sub=10, flat=.9); t.data.materials.append(m_out)
    pad = blob('pad', .105, 2, .15, 6., i, loc=(out.x * .08, out.y * .08, -g + .045), scale=(1.1, 1.1, .45)); smooth(pad); pad.data.materials.append(m_out)
    e = blob('e', .07, 2, .22, 12., i + 4, loc=(0, 0, .02)); smooth(e); e.data.materials.append(m_ember)
    t = join([t, pad, e], 'leg'); paint(t, 'glaze', lambda p, n: (p.z - .02) / .05); paint(t, 'soot', lambda p, n: max(0., 1 - abs(p.z) / .1) * .8); paint(t, 'hot', lambda p, n: 0.); C.part('leg%d' % i, t)
for o in C.objs(): smooth(o, math.radians(46))

def preview(C):
    studio(); frame(C.objs(), 28, 14, lens=50); render(TMP + '/lob_a.png', 24 if '--look' in sys.argv else 48)
if '--look' in sys.argv: C.B.neutral(); preview(C)
else: C.finish(SHIP, m_brk, preview=preview, ktx=True)
