"""The crab: a squat lidded earthenware pot that broke around its middle and learned to bite. Terracotta under a cream slip glaze."""
import sys; sys.path.insert(0, '/home/claude/kiln/art')
from creature import *

FINAL = '--final' in sys.argv
reset(48); C = Creature('crab', 2048 if FINAL else 1024); U = C.B.util
TERRA = (.46, .19, .10)
m_out = mats.ceramic('crab_out', U, body=TERRA, glaze=(.80, .73, .58), glaze_attr='glaze', soot_attr='soot', hot_attr=None, drip=.07, crack=6., crack_seed=1.)
m_in = mats.ceramic('crab_in', U, body=(.10, .07, .06), glaze_attr=None, glazed=0., rings=90., grime=.6, hot_attr='hot', skin=0.)
m_brk = mats.ceramic('crab_break', U, body=(.62, .40, .28), glaze_attr=None, glazed=0., rings=0., grime=.25, hot_attr='hot', skin=0., speck=1.)
m_lava = mats.lava('crab_lava', U)

SEG = 64
# ---- body: the lower half of the pot, its broken rim a row of fangs
rim = tooth_row(SEG, 15, .05, .10, 4)
wob = lambda a, z: 1 + .018 * math.sin(a * 2 + 1.3) + .010 * math.sin(a * 5 + z * 9)
body = shell('body', [(0, -.272), (.13, -.27), (.245, -.215), (.318, -.10), (.345, .03), (.328, .115), (.300, .165), (.300, .185)],
             [(.276, .185), (.278, .16), (.304, .11), (.320, .03), (.292, -.09), (.22, -.19), (.0, -.235)], SEG, m_out, m_in, m_brk, rim, wob)
core = lathe('core', catmull([(.31, -.04), (.22, .0), (.10, .022), (.0, .03)], 6), 24); core.data.materials.append(m_lava)
lugs = []
for s in (-1, 1):
    h = tube('lug', [(s * .30, 0, .10, .034), (s * .43, 0, .125, .036), (s * .455, 0, .0, .036), (s * .34, 0, -.085, .034)], seg=10, sub=12, flat=1.25); h.data.materials.append(m_out)
    if s > 0:  # one handle snapped off short
        c = blob('c', .12, 2, .3, 6., 5, loc=(.50, 0, -.02)); c.data.materials.append(m_brk); h.data.materials.append(m_brk); boolean(h, c)
    lugs.append(h)
body = join([body, core] + lugs, 'body')
paint(body, 'glaze', lambda p, n: (p.z - .035) / .10)
paint(body, 'soot', lambda p, n: max(0., min(1., (p.z - .11) / .10)) * .8 * max(0., min(1., (.345 - math.hypot(p.x, p.y)) / .02)))
paint(body, 'hot', lambda p, n: max(0., 1 - (math.hypot(p.x, p.y, p.z - .0) - .24) / .12) if math.hypot(p.x, p.y) < .31 else 0.)
C.part('body', body)

# ---- lid: the upper half, hinged at the back, fangs pointing down; a piece is missing
lrim = tooth_row(SEG, 13, .05, .10, 9)
lid = shell('lid', [(.300, -.01), (.305, .02), (.285, .06), (.21, .112), (.11, .142), (.058, .158), (.050, .184), (.084, .208), (.078, .238), (.0, .255)][::-1],
            [(.0, .118), (.17, .092), (.262, .04), (.276, -.01)][::-1], SEG, m_out, m_in, m_brk, None, wob)
bpy.data.objects.remove(lid, do_unlink=True)
# build explicitly so the fangs hang from the lower rim: inner apex -> inner rim -> outer rim -> knob
def lid_mesh():
    pi = catmull([(.0, .118), (.17, .092), (.262, .04), (.276, -.01)], 10); po = catmull([(.300, -.01), (.305, .02), (.285, .06), (.21, .112), (.11, .142), (.058, .158), (.050, .184), (.084, .208), (.078, .238), (.0, .255)], 22)
    a = lathe('li', pi, SEG, warp=lambda an, r, z, j, i: (r * wob(an, z), z - (lrim[i] if j == len(pi) - 1 else 0))); a.data.materials.append(m_in)
    b = lathe('lb', [pi[-1], po[0]], SEG, warp=lambda an, r, z, j, i: (r * wob(an, z), z - lrim[i])); b.data.materials.append(m_brk)
    c = lathe('lo', po, SEG, warp=lambda an, r, z, j, i: (r * wob(an, z), z - (lrim[i] if j == 0 else 0))); c.data.materials.append(m_out)
    o = join([c, a, b], 'lid'); cleanup(o, 1e-4); return o
lid = lid_mesh()
cut = blob('c', .13, 3, .35, 5., 11, loc=(-.17, -.17, .10), scale=(1, 1.2, .9)); cut.data.materials.append(m_brk); boolean(lid, cut)
move(lid, (0, -.25, .02))                                     # the hinge is at the back of the rim
paint(lid, 'glaze', lambda p, n: 1.2 - 2.2 * max(0., (p.z - .21) / .06))
paint(lid, 'soot', lambda p, n: max(0., min(1., (.075 - p.z) / .07)) * .9)
paint(lid, 'hot', lambda p, n: .55 * max(0., 1 - math.hypot(p.x, p.y + .25) / .22) if n.z < -.2 else 0.)
C.part('lid', lid)

# ---- legs: a broken handle for a thigh, a claw of pot wall for a shin, embers for joints
for i in range(6):
    sp = C.spec['parts'][2 + i * 2]; a = sp['flags']['ang']; R = random.Random(i * 7 + 3)
    th = tube('th', [(-.03, 0, -.02, .046), (.07, 0, .085, .060 + R.uniform(-.004, .006)), (.18, 0, .145, .055), (.262, 0, .136, .043)], seg=10, sub=9, flat=.78); th.data.materials.append(m_out)
    e = blob('e', .052, 2, .12, 9., i, loc=(0, 0, 0)); smooth(e); e.data.materials.append(m_lava)
    th = join([th, e], 'th'); paint(th, 'glaze', lambda p, n: (p.z - .085 + .03 * math.sin(p.x * 40 + i)) / .05); paint(th, 'soot', lambda p, n: .8 * max(0., 1 - math.hypot(p.x, p.z) / .075) + .8 * max(0., 1 - math.hypot(p.x - .262, p.z - .136) / .06)); paint(th, 'hot', lambda p, n: 0.)
    spin(th, a - math.pi / 2)
    C.part('leg%d' % i, th)
    sh = tube('sh', [(0, 0, .015, .040), (.045 + R.uniform(-.01, .01), 0, -.11, .050), (.105, 0, -.31, .034), (.134, 0, -.516, .005)], seg=8, sub=10, flat=.66, cap=True); sh.data.materials.append(m_out)
    c = blob('c', .035, 2, .3, 14., i + 20, loc=(.085 + R.uniform(-.01, .01), .03 * R.choice((-1, 1)), -.20 - R.uniform(0, .12))); c.data.materials.append(m_brk); sh.data.materials.append(m_brk); boolean(sh, c)
    e = blob('e', .047, 2, .12, 9., i + 9); smooth(e); e.data.materials.append(m_lava)
    sh = join([sh, e], 'sh'); paint(sh, 'glaze', lambda p, n: (p.z + .07 + .03 * math.sin(p.y * 60 + i)) / .04); paint(sh, 'soot', lambda p, n: max(0., 1 - math.hypot(p.x, p.z) / .085) * .9 + max(0., (-.44 - p.z) / .08) * .4); paint(sh, 'hot', lambda p, n: 0.)
    spin(sh, a - math.pi / 2)
    C.part('shin%d' % i, sh)
for o in C.objs(): smooth(o, math.radians(42))


def preview(C):
    C.parts['lid'].rotation_euler = (-.55, 0, 0)       # jaws apart, as it is most of the time in play
    studio(); frame(C.objs(), 28, 16, lens=50)
    render('/home/claude/art/tmp/crab_a.png', 64)
    bpy.context.scene.camera.location = Vector((-1.6, -1.9, 1.5)); camera((-1.5, -1.8, 1.45), (0, 0, .35), 45)
    render('/home/claude/art/tmp/crab_b.png', 64)

C.finish('/home/claude/kiln/assets/h', m_brk, preview=preview, ktx=True)
