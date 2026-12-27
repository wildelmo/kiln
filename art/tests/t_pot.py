import sys, math; sys.path.insert(0, '/home/claude/kiln/art')
import bpy
from kit import *
import mats
from bake import Baker
sc = reset(48)
B = Baker('tpot', 1024)
prof = [(.12, 0), (.26, .01), (.38, .12), (.46, .34), (.44, .58), (.34, .74), (.24, .82), (.22, .88), (.27, .94), (.26, .97), (.21, .95), (.18, .88), (.20, .82), (.30, .72), (.40, .57), (.42, .34), (.34, .14), (.24, .05), (.0, .05)]
o = lathe('jar', prof, seg=96, smooth_n=90, wob=lambda a, z, t: 1 + .012 * math.sin(a * 2 + z * 3) + .006 * math.sin(a * 5 - z * 11))
c = blob('cut', .22, 3, .35, 5., 3, loc=(.25, -.25, .86)); m_break = mats.ceramic('break', B.util, glaze_attr=None, glazed=0., body=mats.BISQUE, rings=0, grime=.2); c.data.materials.append(m_break)
m_out = mats.ceramic('out', B.util, body=mats.TERRA, glaze=mats.CREAM, glaze_attr='glaze')
o.data.materials.append(m_out); o.data.materials.append(m_break)
boolean(o, c)
at = o.data.attributes.new('glaze', 'FLOAT', 'POINT')
for v in o.data.vertices: at.data[v.index].value = (v.co.z - .55) / .3
o.data.attributes.new('hot', 'FLOAT', 'POINT')
smooth(o, math.radians(40))
print('tris', tris(o))
t = time.time()
B.unwrap([o]); B.bake_util([o]); B.bake([o]); B.save('/home/claude/art/tmp/ktx', ktx=False)
print('bake total', time.time() - t)
B.preview([o])
studio(); frame([o], 35, 18)
render('/home/claude/art/tmp/t_pot.png', 48)
