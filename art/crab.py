"""The crab: a squat lidded earthenware pot that broke around its middle and learned to bite. Terracotta under a cream slip glaze."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature import *
FINAL = '--final' in sys.argv
reset(48); C = Creature('crab', 2048 if FINAL else 1024); U = C.B.util
TERRA = (.46, .19, .10)
m_out = mats.ceramic('crab_out', U, body=TERRA, glaze=(.80, .73, .58), glaze_attr='glaze', soot_attr='soot', hot_attr=None, drip=.07, crack=6., crack_seed=1., craze=34., craze_stain=.85, craze_cover=.14, craze_w=.045, grime=.65, wear=.75)
m_in = mats.ceramic('crab_in', U, body=(.10, .07, .06), glaze_attr=None, glazed=0., rings=90., grime=.6, hot_attr='hot', skin=0.)
m_brk = mats.ceramic('crab_break', U, body=(.62, .40, .28), glaze_attr=None, glazed=0., rings=0., grime=.25, hot_attr='hot', skin=0., speck=1.)
m_lava = mats.lava('crab_lava', U, crust=.7, scale=.30)
m_ember = mats.lava('crab_ember', U, crust=1.05, scale=.17, gain=.75)          # joints: a crust of clinker, fire only in its cracks

SEG = 64
# ---- body: the lower half of the pot, its broken rim a row of fangs
rim = None                                                 # the rim broke clean; the fangs are its splinters (below)
def wob(a, z):                                             # thrown by hand, slumped in the firing, knocked about since
    d = ((a - 4.3 + math.pi) % TAU - math.pi); dent = math.exp(-(d / .5) ** 2 - ((z + .08) / .16) ** 2)
    return 1 + .030 * math.sin(a * 2 + 1.3) + .014 * math.sin(a * 3 + z * 7) + .008 * math.sin(a * 7 + z * 11) - .075 * dent
body = shell('body', [(0, -.272), (.13, -.27), (.245, -.215), (.318, -.10), (.345, .03), (.328, .115), (.300, .165), (.300, .185)],
             [(.276, .185), (.278, .16), (.304, .11), (.320, .03), (.292, -.09), (.22, -.19), (.0, -.235)], SEG, m_out, m_in, m_brk, rim, wob)
core = lathe('core', catmull([(.31, -.04), (.22, .0), (.10, .022), (.0, .03)], 6), 24); core.data.materials.append(m_lava)
lugs = []
for s in (-1, 1):
    h = tube('lug', [(s * .30, 0, .10, .034), (s * .43, 0, .125, .036), (s * .455, 0, .0, .036), (s * .34, 0, -.085, .034)], seg=10, sub=12, flat=1.25); h.data.materials.append(m_out)
    if s > 0:  # one handle snapped off short
        c = blob('c', .12, 2, .3, 6., 5, loc=(.50, 0, -.02)); c.data.materials.append(m_brk); h.data.materials.append(m_brk); boolean(h, c)
    lugs.append(h)
hole = blob('c', .085, 3, .4, 9., 31, loc=(math.sin(.85) * .33, -math.cos(.85) * .33, -.06), scale=(1.2, 1.2, .9)); hole.data.materials.append(m_brk); boolean(body, hole)   # a knock right through the wall: fire behind it
teeth = fang_row('fangs', .300, .276, .180, (m_out, m_in, m_brk), 4, 1, 30, (.05, .15), .30, wob)
body = join([body, core, teeth] + lugs, 'body')
paint(body, 'glaze', lambda p, n: (p.z - .035) / .10)
paint(body, 'soot', lambda p, n: max(0., min(1., (p.z - .11) / .10)) * .8 * max(0., min(1., (.345 - math.hypot(p.x, p.y)) / .02)))
paint(body, 'hot', lambda p, n: (max(0., min(1., 1 - (p.z - .0) / .13)) ** 1.6 if math.hypot(p.x, p.y) < .31 and (n.z > .2 or math.hypot(n.x, n.y) > 0 and (n.x * p.x + n.y * p.y) < 0) else 0.))
C.part('body', body)

# ---- lid: the upper half, hinged at the back, fangs pointing down; a piece is missing
lrim = [0.] * SEG
lid = shell('lid', [(.300, -.01), (.305, .02), (.285, .06), (.21, .112), (.11, .142), (.058, .158), (.050, .184), (.084, .208), (.078, .238), (.0, .255)][::-1],
            [(.0, .118), (.17, .092), (.262, .04), (.276, -.01)][::-1], SEG, m_out, m_in, m_brk, None, wob)
bpy.data.objects.remove(lid, do_unlink=True)
# build explicitly so the fangs hang from the lower rim: inner apex -> inner rim -> outer rim -> knob
def lid_mesh():
    pi = catmull([(.0, .118), (.17, .092), (.262, .04), (.276, -.01)], 10); po = catmull([(.300, -.01), (.305, .02), (.285, .06), (.21, .112), (.11, .142), (.058, .158), (.050, .184), (.084, .208), (.078, .238), (.0, .255)], 22)
    a = lathe('li', pi, SEG, warp=lambda an, r, z, j, i: (r * wob(an, z), z - (lrim[i] if j == len(pi) - 1 else 0))); a.data.materials.append(m_in)
    b = lathe('lb', [pi[-1], po[0]], SEG, warp=lambda an, r, z, j, i: (r * wob(an, z), z - lrim[i])); b.data.materials.append(m_brk)
    c = lathe('lo', po, SEG, warp=lambda an, r, z, j, i: (r * wob(an, z), z - (lrim[i] if j == 0 else 0))); c.data.materials.append(m_out)
    o = join([c, a, b], 'lid'); cleanup(o, 1e-4); return join([o, fang_row('lfangs', .300, .276, -.006, (m_out, m_in, m_brk), 9, -1, 28, (.05, .14), .12, wob)], 'lid')
lid = lid_mesh()
cut = blob('c', .13, 3, .35, 5., 11, loc=(-.17, -.17, .10), scale=(1, 1.2, .9)); cut.data.materials.append(m_brk); boolean(lid, cut)
move(lid, (0, -.25, .02))                                     # the hinge is at the back of the rim
paint(lid, 'glaze', lambda p, n: 1.2 - 2.2 * max(0., (p.z - .21) / .06))
paint(lid, 'soot', lambda p, n: max(0., min(1., (.075 - p.z) / .07)) * .9)
paint(lid, 'hot', lambda p, n: .16 * max(0., 1 - math.hypot(p.x, p.y + .25) / .2) if n.z < -.2 else 0.)
C.part('lid', lid)

# ---- legs: a length of pulled handle for a thigh, a sherd of pot wall for a claw, a coal for each joint
strap = lambda a, t: 1 - .30 * math.exp(-(((a + math.pi) % TAU - math.pi) / .55) ** 2) + .10 * math.exp(-((abs((a + math.pi) % TAU - math.pi) - .95) / .3) ** 2)   # a thumb groove down the back
for i in range(6):
    sp = C.spec['parts'][2 + i * 2]; a = sp['flags']['ang']; R = random.Random(i * 7 + 3)
    th = tube('th', [(-.03, 0, -.02, .040), (.07, 0, .085, .050 + R.uniform(-.004, .006)), (.18, 0, .145, .047), (.262, 0, .136, .036)], seg=14, sub=10, flat=1.45, shape=strap); th.data.materials.append(m_out)
    c = blob('c', .05, 2, .35, 12., i + 40, loc=(.30, 0, .135), scale=(1, 1.6, 1.6)); c.data.materials.append(m_brk); th.data.materials.append(m_brk); boolean(th, c)      # snapped off where the claw hangs
    e = blob('e', .036, 2, .22, 16., i, loc=(0, 0, 0)); smooth(e); e.data.materials.append(m_ember)
    th = join([th, e], 'th'); paint(th, 'glaze', lambda p, n: (p.z - .085 + .03 * math.sin(p.x * 40 + i)) / .05); paint(th, 'soot', lambda p, n: .8 * max(0., 1 - math.hypot(p.x, p.z) / .075) + .8 * max(0., 1 - math.hypot(p.x - .262, p.z - .136) / .06)); paint(th, 'hot', lambda p, n: 0.)
    spin(th, a - math.pi / 2)
    C.part('leg%d' % i, th)
    bend = R.uniform(-.012, .012)
    sh = sherd('sh', [(-.012, 0, .035), (.040 + R.uniform(-.008, .008), bend, -.10), (.098, bend * 1.5, -.31), (.134, 0, -.516)], .125 + R.uniform(-.015, .02), .017, .55, i + 60, mats_idx=(0, 0, 1), out=(1, 0, .25))
    sh.data.materials.append(m_out); sh.data.materials.append(m_brk)
    e = blob('e', .033, 2, .22, 16., i + 9); smooth(e); e.data.materials.append(m_ember)
    sh = join([sh, e], 'sh'); paint(sh, 'glaze', lambda p, n: (n.x * 2.2 - .2 + (p.z + .30) * 2.4 + .25 * math.sin(p.y * 70 + i))); paint(sh, 'soot', lambda p, n: max(0., 1 - math.hypot(p.x, p.z) / .07) * .9 + max(0., (-.44 - p.z) / .08) * .5); paint(sh, 'hot', lambda p, n: 0.)
    spin(sh, a - math.pi / 2)
    C.part('shin%d' % i, sh)
for o in C.objs(): smooth(o, math.radians(42))


def preview(C):
    C.parts['lid'].rotation_euler = (-.55, 0, 0)       # jaws apart, as it is most of the time in play
    studio(); frame(C.objs(), 28, 16, lens=50)
    render(TMP + '/crab_a.png', 64)
    bpy.context.scene.camera.location = Vector((-1.6, -1.9, 1.5)); camera((-1.5, -1.8, 1.45), (0, 0, .35), 45)
    render(TMP + '/crab_b.png', 64)

if '--look' in sys.argv: C.B.neutral(); print('tris', sum(tris(o) for o in C.objs())); C.parts['lid'].rotation_euler = (-.55, 0, 0); studio(); frame(C.objs(), 16, 10, lens=50); render(TMP + '/crab_a.png', 24)
else: C.finish(SHIP, m_brk, preview=preview, ktx=True)
