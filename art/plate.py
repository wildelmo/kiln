"""The flying plate: a blue-and-white dinner plate, thrown like a clay pigeon."""
import sys; sys.path.insert(0, '/home/claude/kiln/art')
from creature import *
import paint as brush

reset(48); C = Creature('plate', 512); U = C.B.util
img = brush.to_image('pl_paint', brush.plate(1024).density())
m = mats.ceramic('plate_out', U, body=(.58, .50, .42), glaze=(.80, .81, .78), paint=img, glaze_attr='glaze', hot_attr=None, rings=0., craze=60., grime=.5, wear=.6, crack=9., crack_seed=2., paint_k=(5.2, 3.8, 1.5), drip=.02)
m_brk = mats.ceramic('plate_break', U, body=(.62, .54, .46), glaze_attr=None, glazed=0., rings=0., grime=.2, hot_attr='hot', skin=0., speck=1.)
o = lathe('body', [(.02, -.022), (.13, -.022), (.14, -.040), (.155, -.040), (.165, -.020), (.25, .012), (.292, .030), (.300, .040), (.292, .046), (.24, .024), (.17, .004), (.10, -.004), (.02, -.006)], 40, smooth_n=30, close_bottom=True, close_top=True)
for d in o.data.uv_layers['paint'].data: d.uv = (.5, .5)
me = o.data
for l in me.loops: co = me.vertices[l.vertex_index].co; me.uv_layers['paint'].data[l.index].uv = (.5 + co.x / .62, .5 + co.y / .62)
o.data.materials.append(m); xf(o, rot=(math.pi / 2, 0, 0)); apply_xf(o)                        # the game's plate faces the player: its face is the xy plane
paint(o, 'glaze', lambda p, n: 1. if not (.0 < p.y < .045 and .135 < math.hypot(p.x, p.z) < .16 and n.y > .5) else -1.); paint(o, 'hot', lambda p, n: 0.)
C.part('body', o); smooth(o, math.radians(46))

def preview(C):
    studio(); frame(C.objs(), 30, 16, lens=50); render('/home/claude/art/tmp/plate_a.png', 24 if '--look' in sys.argv else 48)
if '--look' in sys.argv: C.B.neutral(); preview(C)
else: C.finish('/home/claude/kiln/assets/h', m_brk, preview=preview, ktx=True)
