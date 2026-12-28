"""The cup thief: a handled tea bowl on two sherd legs, its rim bitten into teeth. A black iron-glazed bowl of the kind that gets mended
with gold: the glaze breaks to rust on the rim and every edge, and the old breaks shine. Dark on the white plate, so a thief is easy to spot."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature import *

reset(48); C = Creature('cup', 1024); U = C.B.util
m_out = mats.ceramic('cup_out', U, body=(.36, .27, .20), glaze=(.030, .021, .016), glaze_thin=(.52, .21, .05), glaze_deep=(.010, .009, .010), glaze_attr='glaze', soot_attr='soot', hot_attr=None, drip=.09,
                     craze=0., craze_stain=0., wear=.9, grime=.3, rings=170., gloss=.05, gold_attr='gold', crack=10., crack_seed=5., speck=.9)
m_in = mats.ceramic('cup_in', U, body=(.10, .075, .06), glaze_attr=None, glazed=0., rings=90., grime=.6, hot_attr='hot', skin=0.)
m_brk = mats.ceramic('cup_break', U, body=(.56, .43, .32), glaze_attr=None, glazed=0., rings=0., grime=.25, hot_attr='hot', skin=0., speck=1.)
m_lava = mats.lava('cup_lava', U, crust=.7, scale=.30); m_ember = mats.lava('cup_ember', U, crust=1.05, scale=.17, gain=.75)

SEG = 48; rim = tooth_row(SEG, 13, .0, .030, 6)                                               # the lip is chipped all the way round; the fangs stand on it across the front
wob = lambda a, z: 1 + .025 * math.sin(a * 2 + .6) + .012 * math.sin(a * 3 + z * 9)
body = shell('body', [(0, -.185), (.10, -.19), (.115, -.165), (.13, -.15), (.21, -.06), (.262, .08), (.28, .22), (.287, .30)], [(.262, .30), (.255, .22), (.238, .09), (.19, -.04), (.11, -.115), (0, -.13)], SEG, m_out, m_in, m_brk, rim, wob, smooth_n=(18, 12))
bite = blob('c', .10, 3, .4, 8., 4, loc=(-.24, -.12, .30), scale=(1, 1, 1.2)); bite.data.materials.append(m_brk); boolean(body, bite)
core = lathe('core', catmull([(.19, -.03), (.12, -.075), (.0, -.09)], 5), 20); core.data.materials.append(m_lava)
hd = tube('handle', [(0, .255, .20, .028), (0, .40, .235, .034), (0, .475, .10, .035), (0, .41, -.03, .031), (0, .245, -.055, .027)], seg=12, sub=18, flat=1.35, shape=strap); hd.data.materials.append(m_out)
fangs = fang_row('fangs', .287, .262, .296, (m_out, m_in, m_brk), 7, 1, 25, (.06, .17), .14, wob, arc=(-1.95, 1.95), miss=.16)
body = join([body, core, hd, fangs], 'body')
paint(body, 'gold', lambda p, n: 1.); paint(body, 'glaze', lambda p, n: (p.z + .135) / .03); paint(body, 'soot', lambda p, n: max(0., min(1., (p.z - .20) / .08)) * .7 * (math.hypot(p.x, p.y) < .3))
paint(body, 'hot', lambda p, n: max(0., min(1., 1 - (p.z + .09) / .22)) ** 1.5 if math.hypot(p.x, p.y) < .262 and p.z > -.14 and n.z > -.5 else 0.)
C.part('body', body)
for nm, sx in (('legL', -1), ('legR', 1)):
    g = C.world[nm].z
    sh = sherd('sh', [(0, .01, .05), (sx * .012, -.035, -g * .45), (0, -.015, -g + .004)], .085, .014, .5, 30 + sx, nu=4, nv=8, mats_idx=(0, 0, 1), out=(0, -1, .15)); sh.data.materials.append(m_out); sh.data.materials.append(m_brk)
    e = blob('e', .034, 2, .22, 16., 3 + sx); smooth(e); e.data.materials.append(m_ember); sh = join([sh, e], 'sh')
    paint(sh, 'gold', lambda p, n: 1.); paint(sh, 'glaze', lambda p, n: -n.y * 2.4 - .2 + (p.z + g * .5) * 5); paint(sh, 'soot', lambda p, n: max(0., 1 - math.hypot(p.y, p.z) / .06) * .9); paint(sh, 'hot', lambda p, n: 0.); C.part(nm, sh)
for o in C.objs(): smooth(o, math.radians(46))

def preview(C):
    studio(); frame(C.objs(), 30, 16, lens=50); render(TMP + '/cup_a.png', 24 if '--look' in sys.argv else 48)
if '--look' in sys.argv: C.B.neutral(); preview(C)
else: C.finish(SHIP, m_brk, preview=preview, ktx=True)
