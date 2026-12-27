"""The nesting doll: a lidded jar in peacock turquoise that opens at the waist like a mouth, with a smaller one inside it.
The copper glaze pools dark in the hollows, runs thin and pale on every rim and is crazed all over; the face is a breach with the fire showing.
(Oxblood red is kept for the harbour's keeper.)"""
import sys; sys.path.insert(0, '/home/claude/kiln/art')
from creature import *
import paint as brush

reset(48); C = Creature('doll', 1024); U = C.B.util
gz = dict(body=(.60, .54, .47), glaze=(.030, .245, .25), glaze_thin=(.56, .62, .50), glaze_deep=(.006, .075, .10), glaze_attr='glaze', soot_attr='soot', drip=.07, craze=30., craze_stain=1., craze_cover=.10, craze_w=.05, wear=.75, grime=.55,
          rings=150., gloss=.06, gold_attr='gold', crack=5., speck=.5)
HP = 1.1                                                                  # black brushwork under the turquoise, as on Kashan ware
img = brush.to_image('doll_p', brush.strip(1024, TAU * .40, [(.09, .010, 'rule', 0, {}), (.12, .15, 'lappets', 14, dict(lw=.009)), (.31, .010, 'rule', 0, {}), (.35, .13, 'fret', 22, dict(lw=.010)), (.52, .010, 'rule', 0, {}),
                                                            (.56, .27, 'scales', 15, dict(rows=3, lw=.009)), (.87, .012, 'rule', 0, {}), (.92, .18, 'solid', 0, dict(a=.8))], HP, seed=6).density())
m_out = mats.ceramic('doll_out', U, hot_attr=None, crack_seed=7., paint=img, paint_k=(4.4, 4.0, 3.4), **gz)
m_in = mats.ceramic('doll_in', U, body=(.10, .07, .06), glaze_attr=None, glazed=0., rings=90., grime=.6, hot_attr='hot', skin=0.)
m_brk = mats.ceramic('doll_break', U, body=(.66, .60, .52), glaze_attr=None, glazed=0., rings=0., grime=.25, hot_attr='hot', skin=0., speck=1.)
m_lava = mats.lava('doll_lava', U, crust=.7, scale=.35)
def attrs(o, glaze=lambda p, n: 1., soot=lambda p, n: 0., hot=lambda p, n: 0., gold=lambda p, n: 0.):
    paint(o, 'glaze', glaze); paint(o, 'soot', soot); paint(o, 'hot', hot); paint(o, 'gold', gold); return o

SEG = 56
wb = lambda a, z: 1 + .05 * math.sin(a + .8) * min(1., z / .5) + .02 * math.sin(a * 3 + z * 7)                     # slumped in the firing
body = shell('body', [(0, 0), (.22, 0), (.25, .015), (.34, .10), (.42, .32), (.408, .50), (.378, .575)], [(.346, .575), (.372, .50), (.386, .32), (.31, .12), (.20, .05), (0, .04)], SEG, m_out, m_in, m_brk,
             tooth_row(SEG, 15, .04, .095, 8), wb, smooth_n=(18, 12))
uv_mul(body, 'paint', 1, 1 / HP)
pool = lathe('pool', catmull([(.375, .30), (.22, .275), (0, .265)], 6), 24); pool.data.materials.append(m_lava)
body = join([body, pool], 'body')
attrs(body, glaze=lambda p, n: (p.z - .025) / .03, soot=lambda p, n: max(0., min(1., (p.z - .44) / .1)) * .7, hot=lambda p, n: max(0., min(1., 1 - (p.z - .27) / .26)) ** 1.5 if math.hypot(p.x, p.y) < .39 and p.z > .1 and (n.z > .3 or n.x * p.x + n.y * p.y < 0) else 0.,
      gold=lambda p, n: 1. if math.sin(math.atan2(p.x, p.y) * 2 + 1) > .2 else 0.)
C.part('body', body)

wt = lambda a, z: 1 + .07 * math.sin(a - 1.1) * min(1., max(0., z) / .5) + .03 * math.sin(a * 3 - z * 8)
top = lid_shell('top', [(0, .37), (.20, .33), (.31, .20), (.346, .01)], [(.378, .0), (.392, .035), (.368, .13), (.31, .29), (.238, .41), (.214, .49), (.248, .565), (.238, .66), (.15, .745), (.06, .775), (0, .78)], SEG, m_out, m_in, m_brk,
                tooth_row(SEG, 13, .04, .09, 10), wt, smooth_n=(10, 30))
uv_mul(top, 'paint', 1, 1 / HP)
face = blob('c', .13, 3, .4, 6., 21, loc=(.03, -.33, .30), scale=(1, 1, 1.25)); face.data.materials.append(m_brk); boolean(top, face)        # where a face would be painted: stove in, the fire behind it
nick = blob('c', .07, 2, .4, 9., 23, loc=(-.22, .12, .62)); nick.data.materials.append(m_brk); boolean(top, nick)
fire = blob('fire', .15, 3, .2, 6., 5, loc=(.02, -.10, .28)); fire.data.materials.append(m_lava)
top = join([top, fire], 'top'); move(top, (0, -.30, 0))                                                                                   # the hinge is at the back of the waist
attrs(top, soot=lambda p, n: max(0., 1 - math.hypot(p.x - .03, p.y + .63, p.z - .30) / .26) * .9, hot=lambda p, n: (max(0., 1 - math.hypot(p.x - .02, p.y + .40, p.z - .28) / .30) ** 1.3 if (n.x * p.x + n.y * (p.y + .30)) < 0 or n.z < -.3 else 0.),
      gold=lambda p, n: 1. if math.sin(math.atan2(p.x, p.y + .3) * 3 + p.z * 4) > .3 else 0.)
C.part('top', top)
for o in C.objs(): smooth(o, math.radians(46))

def preview(C):
    C.parts['top'].rotation_euler = (.32, 0, 0)
    studio(); frame(C.objs(), 28, 14, lens=50); render('/home/claude/art/tmp/doll_a.png', 24 if '--look' in sys.argv else 48)
if '--look' in sys.argv: C.B.neutral(); preview(C)
else: C.finish('/home/claude/kiln/assets/h', m_brk, preview=preview, ktx=True)
