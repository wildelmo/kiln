"""The Maker: a colossus of crazed white ware, about 170 m tall if he stood straight. In the last level the terrace is at the height of
his chest. He is thrown ware like everything else here, made in pieces and jointed: an egg for a head, broken open across the brow with the
melt still in it, cobalt poured over his shoulders before the firing and frozen as it ran, three mended sherds over the fire in his chest,
one arm ending in a hand as big as the player's floor, the other snapped off and hollow.

Frame: metres, waist at the origin, he faces -Y, his right is -X. Rest pose (what the game's rig holds): arms straight down, the hand with
its palm to the front and the thumb outside. The arm is MODELLED held out in front, palm down, which is how he was fired: the glaze ran off
it that way, and the material is told so (mats.ceramic frame=).
  --look   pose him over the terrace and render from the player's eyes at the headset's field of view (no bake)
  --clay   the same in plain grey, to judge shapes
  --rig    write the skeleton only: src/colossus_rig.js and the colossus entry of art/ref/species.json"""
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creature import *
from mathutils import Quaternion

LOOK = '--look' in sys.argv; CLAY = '--clay' in sys.argv; RIGONLY = '--rig' in sys.argv; FAST = '--fast' in sys.argv; T0 = time.time()     # --fast: a coarse torso, for trying poses
def tick(s): print(f'[{time.time() - T0:6.1f}s] {s}'); sys.stdout.flush()
def arg(k, d): return type(d)(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
reset(40); SPEC.setdefault('colossus', dict(parts=[])); C = Creature('colossus', arg('--size', 2048)); B = C.B; U = B.util; OUT = arg('--to', SHIP)
S = 26.                                                                     # feature scale against a pot one metre tall: craze cells near a metre across
SH = Vector((-20., 0., 22.)); SHL = Vector((20., 0., 22.)); HEAD = Vector((0., -1., 27.))
RA = Matrix(((-1, 0, 0), (0, 0, 1), (0, 1, 0)))                             # the arm as modelled (out in front, palm down) -> as rigged (down, palm forward)
SD = Vector((.80, -.30, .52)).normalized(); RL = SD.rotation_difference(Vector((0, 0, -1))).to_matrix()    # the stump as modelled (lifted) -> down
white = dict(body=(.60, .54, .47), glaze=(.83, .79, .70), glaze_attr='glaze', soot_attr='soot', drip=.05, drip_scale=13., craze=62. if LOOK else 0., craze_stain=.55, craze_cover=.16, craze_w=.022, wear=.8, grime=.6,
             rings=0., gloss=.07, gold_attr='gold', crack=2.6, speck=.6, scale=S, pour_attr='pour', pour_k=(4.2, 2.9, .62), pour_drip=.045)
m_out = mats.ceramic('co_out', U, hot_attr=None, crack_seed=3., **white)
m_arm = mats.ceramic('co_arm', U, hot_attr=None, crack_seed=5., frame=RA.transposed().to_euler('XYZ'), **white)
m_stump = mats.ceramic('co_stump', U, hot_attr=None, crack_seed=7., frame=RL.transposed().to_euler('XYZ'), **white)
m_in = mats.ceramic('co_in', U, body=(.085, .06, .05), glaze_attr=None, glazed=0., rings=30., grime=.6, hot_attr='hot', skin=0., scale=S)
m_brk = mats.ceramic('co_break', U, body=(.64, .58, .50), glaze_attr=None, glazed=0., rings=0., grime=.3, hot_attr='hot', skin=0., speck=1., scale=S)
m_lava = mats.lava('co_lava', U, crust=.42, scale=S * .16); m_coal = mats.lava('co_coal', U, crust=1.15, scale=S * .25, gain=.5)
m_blue = mats.ceramic('co_blue', U, body=(.60, .54, .47), glaze=(.030, .050, .30), glaze_thin=(.10, .20, .62), glaze_deep=(.010, .014, .10), glaze_attr=None, glazed=1., craze=0., craze_stain=0., rings=0., gloss=.05, hot_attr=None, scale=S)
m_gold = mats.simple('co_gold', U, base=(.86, .62, .25), rough=.34, metal=1., grime=.3, wear=.2, scale=S)
m_cut = bpy.data.materials.new('co_cut'); m_hole = bpy.data.materials.new('co_hole')


def attrs(o, glaze=lambda p, n: 1., soot=lambda p, n: 0., hot=lambda p, n: 0., gold=lambda p, n: 1., pour=lambda p, n: -4.):          # -4: far enough from the pour that no tear of it reaches
    paint(o, 'glaze', glaze); paint(o, 'soot', soot); paint(o, 'hot', hot); paint(o, 'gold', gold); paint(o, 'pour', pour); return o
def wave(a, k, ph=0.): return max(0., math.sin(a * k + ph)) ** 5
def mat(o, *ms):
    o.data.materials.clear()
    for m in ms: o.data.materials.append(m)
    return o
def cut(o, c, m=None, **kw): mat(c, m or m_cut); return boolean(o, c, **kw)
def half(co, no, size=60.):
    """A block filling the half-space on the no side of the plane through co."""
    no = Vector(no).normalized(); bpy.ops.mesh.primitive_cube_add(size=size, location=Vector(co) + no * size / 2, rotation=no.to_track_quat('Z', 'Y').to_euler()); return bpy.context.object
def hollow(o, at, d, r, depth, seed, coal=0.):
    """Break the end off and show that he is thrown ware inside: a ragged break, then the dark hollow behind it (and coals in it)."""
    at, d = Vector(at), Vector(d).normalized()
    cut(o, xf(blob('c', r * 1.7, 3, .22, 1.1 / r, seed), loc=at + d * r * 1.25))
    q = d.to_track_quat('Z', 'Y').to_euler()
    cut(o, xf(blob('h', 1., 3, .10, 1.4, seed + 1, scale=(r * .80, r * .80, depth)), loc=at - d * depth * .45, rot=q), m_hole)
    if coal:
        c = xf(blob('coal', r * coal, 2, .25, 1.6 / r, seed + 2), loc=at - d * depth * .55); smooth(c); mat(c, m_coal); paint(c, 'hot', lambda p, n: 1.); return join([o, c], o.name)
    return o
def drips(name, pts):
    """Glaze that ran to the underside and froze as it hung: pts = [(x, y, z, length, radius)], each from where it leaves the body."""
    out = [tube(f'{name}{i}', [(x, y, z + r * 1.6, r * 1.6), (x, y, z - L * .25, r * .8), (x, y, z - L * .72, r * .62), (x, y, z - L * .93, r * 1.05), (x, y, z - L, r * .7)], seg=8, sub=10) for i, (x, y, z, L, r) in enumerate(pts)]
    o = join(out, name); mat(o, m_blue); attrs(o); return o
def seam(on, pts, r, seed=0, step=.9, lift=.0):
    """A mend: a bead of gold laid along a break. pts are joined, shaken a little as a fracture runs, and pressed onto the surface of `on`."""
    import random as _r
    R = _r.Random(seed); P = [Vector(p) for p in pts]; path = []
    for a, b in zip(P[:-1], P[1:]):
        n = max(1, int((b - a).length / step)); side = (b - a).cross(Vector((.3, .5, .8))).normalized()
        for i in range(n): path.append(a.lerp(b, i / n) + side * R.uniform(-.30, .30) * step)
    path.append(P[-1]); out = []
    for p in path:
        ok, co, no, _ = on.closest_point_on_mesh(p); out.append((*(co + no * (lift + r * .25)), r * R.uniform(.75, 1.2)))
    o = tube('seam', out, seg=6, sub=len(out) * 2, flat=.55); mat(o, m_gold); attrs(o); return o


PARTS = {}                                                                 # name: [object in the rest body frame, pivot, parent, far end or None]
BOX = {}                                                                   # name: (min, max) of the body of the part in the rest frame, without drips, seams and runs: what a shot can hit
def part(name, o, pivot, parent=None, tip=None, xform=None, extra=()):
    for e in (o, *extra):
        if xform is not None: e.data.transform(xform); e.data.update()
    v = np.array([w.co[:] for w in o.data.vertices]); BOX[name] = (v.min(0), v.max(0))
    if extra: o = join([o, *extra], name)
    o.name = name; o.data.name = name; PARTS[name] = [o, Vector(pivot), parent, None if tip is None else Vector(tip)]; return o
def about(R, c): return Matrix.Translation(c) @ R.to_4x4() @ Matrix.Translation(-Vector(c))
XA = about(RA, SH); XL = about(RL, SHL)

# ------------------------------------------------------------------ torso: slabs of muscle laid on a barrel, down to a ball that turns in the skirt
def coal(name, c, r, seed, sc=(1, 1, 1)):
    o = xf(blob(name, r, 3, .10, 1.4 / r, seed, scale=sc), loc=c); smooth(o); mat(o, m_coal); attrs(o, hot=lambda p, n: 1.); return o
def rim(name, c, axis, a, b, t, m=None): o = ring(name, c, axis, a, b, t); mat(o, m or m_blue); attrs(o); return o
# Seen from the plate he is a bust: breast, shoulders, neck and head, from the height of his own breastbone. So the breast is two flat
# slabs with a square lower edge and a furrow between, the shoulders a yoke that slopes up to a thick neck, collar bones on top:
# built from cross-sections (kit.loft) and welded with creases (kit.fuse). Melted balls made him a balloon man.
core = loft('core', [(0, 0, -6.5, 6.5, 6.5, 2.), (0, 0, -3., 9.1, 8.7, 2.1), (0, -.3, 1., 9.5, 7.6, 2.4), (0, -.7, 6.5, 10.5, 7.2, 2.8), (0, -.6, 11.5, 13.4, 8.0, 3.0), (0, -.2, 16.2, 16.6, 8.7, 3.2),
                     (0, .4, 20.4, 18.2, 8.0, 3.2), (0, 1.2, 23.3, 14.6, 6.6, 2.8), (0, 1.4, 25.5, 8.2, 5.8, 2.4), (0, 1.0, 27.4, 5.7, 5.5, 2.1)], seg=56, sub=6)
bits = [core]
for s_ in (-1, 1):
    bits += [loft('pec', [(s_ * 7.9, -7.0, 12.7, 6.4, 1.0, 3.4), (s_ * 8.0, -7.9, 13.7, 7.5, 2.7, 3.7), (s_ * 8.1, -8.4, 16.6, 7.7, 3.3, 3.5), (s_ * 8.5, -8.0, 19.6, 7.6, 2.9, 3.0), (s_ * 9.6, -6.7, 21.9, 7.0, 1.7, 2.6)], seg=40, sub=5),
             loft('trap', [(s_ * 2.5, 1.8, 26.5, 2.3, 4.5, 2.4), (s_ * 8.5, 1.8, 25.2, 2.7, 5.1, 2.6), (s_ * 15.8, 1.0, 23.5, 2.4, 4.7, 2.6)], seg=24, sub=5),
             loft('socket', [(s_ * 15.6, .3, 17.4, 2.6, 3.2, 2.4), (s_ * 16.6, .4, 20.8, 4.4, 5.4, 2.6), (s_ * 16.9, .4, 23.6, 3.6, 4.6, 2.4)], seg=24, sub=4),
             tube('clav', [(s_ * 1.3, -7.2, 22.5, .75), (s_ * 6., -7.4, 23.0, .85), (s_ * 11.5, -6.0, 23.5, .9), (s_ * 16., -3.2, 23.9, .8)], seg=10, sub=18),
             loft('lat', [(s_ * 9.6, 1.2, 4.5, 2.4, 5.6, 2.6), (s_ * 12.6, 2.2, 11., 3.6, 6.6, 2.8), (s_ * 14.8, 2.0, 16.5, 3.4, 6.4, 2.8)], seg=24, sub=4),
             loft('rib', [(s_ * 9.9, -4.2, 8.2, 2.6, 3.6, 2.8), (s_ * 10.6, -4.0, 10.8, 3.0, 4.0, 2.8), (s_ * 11.0, -3.6, 12.6, 2.4, 3.4, 2.8)], seg=20, sub=4)]
    for z in (10.4, 6.6, 2.9): bits += [loft('ab', [(s_ * 3.15, -7.5, z - 1.6, 2.3, 1.0, 3.6), (s_ * 3.15, -8.25, z, 2.75, 1.75, 3.8), (s_ * 3.15, -7.6, z + 1.6, 2.3, 1.0, 3.6)], seg=24, sub=4)]
torso = fuse('torso', bits, voxel=.6 if FAST else .3, relax=3, tris_max=24000, noise_amp=.06, noise_scale=.12, seed=3); mat(torso, m_out); tick('torso')
# the fire in his chest, behind three sherds that were broken once and put back with gold
HEART = Vector((0., -7.4, 15.4)); cap = dup(torso, 'cap'); cut(cap, xf(blob('c', 6.3, 3, .10, .25, 61, scale=(1., .85, 1.05)), loc=HEART + Vector((0, -2.2, 0))), op='INTERSECT')
cut(torso, xf(blob('c', 5.6, 3, .14, .3, 62, scale=(1., .95, 1.05)), loc=HEART + Vector((0, -1.6, 0))), m_hole)
c1, n1 = HEART + Vector((.9, 0, 0)), Vector((1., 0, .14)); c2, n2 = HEART + Vector((0, 0, -.4)), Vector((-.10, 0, 1.))
pA = dup(cap, 'plateA'); cut(pA, half(c1, n1)); pB = dup(cap, 'plateB'); cut(pB, half(c1, -n1)); cut(pB, half(c2, -n2)); pC = cap; cut(pC, half(c1, -n1)); cut(pC, half(c2, n2))
tongue = lambda p: 21.6 - 2.6 * wave(math.atan2(p.x, -p.y), 5., .8) - 1.2 * wave(math.atan2(p.x, -p.y), 9., 2.1)        # poured over the shoulders: a line across the breast and the back
pour_t = lambda p, n: (p.z - tongue(p)) / 9. + max(0., n.z) * .05                                                     # shallow, so that the tears the glaze adds below the line run metres down him
for nm, o in (('plateA', pA), ('plateB', pB), ('plateC', pC)):
    mat(o, m_out, m_cut); v = [w.co for w in o.data.vertices]; c = sum(v, Vector()) / len(v)
    for w in o.data.vertices: w.co = c + (w.co - c) * .965 + Vector((0, -.22, 0))
    attrs(o, pour=pour_t)
sm = [seam(torso, [c1 + Vector((n1.z * -t, -6, t)) for t in (-6.2, -3, 0, 3, 6.4)], .085, 1, lift=.12), seam(torso, [c2 + Vector((t, -6, t * .10)) for t in (.9, 3.4, 6.3)], .08, 2, lift=.12)]
sm += [seam(torso, [HEART + Vector((math.sin(a) * 6.1, -6, math.cos(a) * 6.3)) for a in [i / 14 * TAU for i in range(15)]], .09, 3)]
sm += [seam(torso, p, .075, 4 + i) for i, p in enumerate(([(-6.2, -9, 15.4), (-10.5, -8, 12.2), (-12.8, -6, 7.2), (-11.4, -6, 2.5)], [(5.4, -9, 12.), (7.2, -9, 7.5), (4.4, -9, 3.2), (5.6, -9, -1.)], [(3.6, -9, 20.8), (9.5, -8, 23.), (15.2, -4, 24.6)]))]
attrs(torso, pour=pour_t, soot=lambda p, n: max(0., 1 - (p - HEART).length / 7.) * .8, hot=lambda p, n: max(0., 1 - (p - HEART).length / 6.))
sm += [coal('cs', SH + Vector((.8, 0, -.2)), 4.7, 81), coal('cs', SHL + Vector((-.8, 0, -.2)), 4.7, 82), coal('cn', HEAD + Vector((0, 1.2, .2)), 3.9, 83), rim('rn', (0, 1., 27.6), (0, 0, 1), 5.6, 5.5, .7)]   # the fire at a joint is a line of light between two shells, not a ball on show
part('torso', torso, (0, 0, 0), extra=sm); tick('chest')
for nm, o in (('plateA', pA), ('plateB', pB), ('plateC', pC)):
    v = [w.co for w in o.data.vertices]; part(nm, o, sum(v, Vector()) / len(v), 'torso')
heart = xf(blob('heart', 3.4, 3, .16, .5, 63), loc=HEART + Vector((0, .6, 0))); smooth(heart); mat(heart, m_lava); attrs(heart, hot=lambda p, n: 1.); part('heart', heart, HEART + Vector((0, .6, 0)), 'torso')

# ------------------------------------------------------------------ below the waist he is a thrown bell, fluted like a robe, standing in the sea, with his fire showing in a ring where the torso turns
ss_ = lambda x, a, b: min(1., max(0., (x - a) / (b - a))) ** 2 * (3 - 2 * min(1., max(0., (x - a) / (b - a))))
SK = [(0, -3.2), (10.9, -3.2), (11.2, .8), (11.8, 1.6), (12.7, 1.4), (13.2, .2), (13.3, -4.4), (13.9, -5.4), (14.3, -9.), (15.6, -20.), (17.6, -34.), (20.2, -48.), (23.4, -62.), (24.6, -66.5), (24.2, -67.5), (0, -67.5)]
skirt = lathe('hips', SK, 96, wob=lambda a, z, t: 1 + (.030 * math.cos(a * 22) - .012 * math.cos(a * 44)) * ss_(-z, 5.5, 12.) + .12 * ss_(-z, 6., 60.) * abs(math.sin(a)) ** 2); mat(skirt, m_out)
cleanup(skirt, 1e-3)
for i in range(14):
    a = (i + .5) / 14 * TAU; cut(skirt, xf(blob('c', 1., 2, .08, 1., 90 + i, scale=(1.25, 2.2, 1.75)), loc=(math.sin(a) * 13.2, -math.cos(a) * 13.2, -1.8), rot=(0, 0, a)), m_hole)
assign(skirt, m_coal, lambda c, n, f: n.z > .7 and c.z > -3.6 and math.hypot(c.x, c.y) < 11.)
attrs(skirt, hot=lambda p, n: (1. if (p.z > -3.6 and math.hypot(p.x, p.y) < 11.2) else max(0., 1 - abs(math.hypot(p.x, p.y) - 12.6) / 1.2) * max(0., 1 - abs(p.z + 1.8) / 2.)),
      soot=lambda p, n: max(0., 1 - abs(p.z + 1.2) / 3.4) * .6, pour=lambda p, n: (-58.5 - p.z) / 1.5)
part('hips', skirt, (0, 0, 0), 'torso'); tick('hips')

# ------------------------------------------------------------------ head: an egg with no face, broken open across the brow, the melt still in it
EGG = [(0, .3), (2.6, .7), (4.6, 2.5), (5.9, 5.5), (6.5, 9.), (6.5, 11.6), (5.9, 14.3), (4.4, 16.4), (2.3, 17.4), (0, 17.7)]
egg = lathe('egg', EGG, 44, smooth_n=30); mat(egg, m_out)
inner = lathe('inner', [(r * .90, 9. + (z - 9.) * .93) for r, z in EGG], 32, smooth_n=22); cut(egg, inner, m_hole)
BRK = Vector((3.3, -4.3, 13.4))
CA = lambda: xf(blob('c', 3.9, 3, .22, .5, 14, scale=(1.1, 1., 1.25)), loc=Vector((-1.9, -5.6, 12.4)))              # the sherd that still hangs over his brow
CB = lambda: xf(blob('c', 3.6, 3, .22, .5, 15, scale=(1.2, 1.2, .9)), loc=Vector((2.2, .6, 17.2)))                 # and the crown
breach = [xf(blob('c', 4.6, 3, .30, .45, 11, scale=(1., 1., 1.15)), loc=BRK + Vector((.9, -1., 1.6))), xf(blob('c', 3.1, 3, .30, .6, 16, scale=(.9, 1., 1.25)), loc=Vector((4.2, -5.2, 8.9))),
          xf(blob('c', 1.8, 3, .35, .9, 12), loc=BRK + Vector((3.3, 2.4, -1.))), xf(blob('c', 1.5, 3, .35, .9, 13), loc=Vector((5.0, -4.6, 5.9)))]
sA = dup(egg, 'shellA'); cut(sA, CA(), op='INTERSECT'); sB = dup(egg, 'shellB'); cut(sB, CB(), op='INTERSECT'); cut(sB, CA())
for o in (sA, sB):
    for c in breach: cut(o, dup(c), keep=False)
cut(egg, CA()); cut(egg, CB())
for c in breach: cut(egg, c)
tick('head')
run = tube('run', [(3.75, -5.35, 7.3, .50), (3.6, -5.15, 5.6, .46), (3.15, -4.5, 3.7, .40), (2.7, -3.9, 2.3, .36), (2.65, -4.0, 1.2, .34), (2.65, -4.0, .3, .62), (2.65, -4.0, -.2, .40)], seg=10, sub=22); mat(run, m_lava); attrs(run, hot=lambda p, n: 1.)
fire = xf(blob('fire', 5.2, 3, .12, .5, 21, scale=(1., 1., 1.22)), loc=Vector((.2, .2, 9.3))); smooth(fire); mat(fire, m_lava); attrs(fire, hot=lambda p, n: 1.)
hot_h = lambda p, n: max(0., 1 - (p - BRK).length / 8.)
for o in (egg, sA, sB, fire, run): xf(o, loc=HEAD); apply_xf(o)
attrs(egg, soot=lambda p, n: max(0., 1 - (p - HEAD - BRK).length / 9.5) * .85, hot=lambda p, n: max(0., 1 - (p - HEAD - BRK).length / 8.))
part('head', egg, HEAD, 'torso', tip=(0, 0, 17.7))
part('fire', fire, HEAD + Vector((0, 0, 9.)), 'head', extra=[run])
for nm, o in (('shellA', sA), ('shellB', sB)):
    attrs(o, soot=lambda p, n: max(0., 1 - (p - HEAD - BRK).length / 9.5) * .6); v = [w.co for w in o.data.vertices]; part(nm, o, sum(v, Vector()) / len(v), 'head')

# ------------------------------------------------------------------ the arm with the hand (modelled held out in front)
EL = SH + Vector((0, -26., 0)); WR = EL + Vector((0, -24., 0)); KN = WR + Vector((0, -11., .3))
# Cross-sections again, welded with creases: the shoulder a cap that runs to a point half way down the upper arm, a slab of muscle in front
# and one behind, the forearm thick below the elbow and flat at the wrist. (Modelled +x is the outer side, +z the back of the arm.)
ab_ = [loft('ua', [(SH.x, -3., SH.z, 5.0, 4.9, 2.3), (SH.x, -9., SH.z, 5.0, 5.3, 2.6), (SH.x, -15., SH.z, 4.6, 4.9, 2.6), (SH.x, -21., SH.z, 3.9, 3.9, 2.4), (SH.x, -25.2, SH.z, 3.6, 3.6, 2.2)], seg=32, sub=5),
       loft('bi', [(SH.x - .2, -5.5, SH.z - 2.6, 3.2, 2.2, 3.), (SH.x - .2, -11.5, SH.z - 3.2, 3.9, 3.0, 3.2), (SH.x - .2, -17.5, SH.z - 2.4, 3.0, 2.1, 3.)], seg=24, sub=5),
       loft('tri', [(SH.x + .8, -7., SH.z + 2.6, 3.4, 2.3, 3.), (SH.x + 1., -13., SH.z + 3.0, 3.7, 2.7, 3.2), (SH.x + .6, -19.5, SH.z + 2.0, 2.7, 1.9, 3.)], seg=24, sub=5),
       loft('delt', [(SH.x + 1., 3.4, SH.z + .8, 3.6, 3.7, 2.4), (SH.x + 1.2, -1., SH.z + 1., 6.3, 5.9, 2.6), (SH.x + 1.5, -6., SH.z + 1.2, 5.2, 4.6, 2.8), (SH.x + 1.6, -10.5, SH.z + 1., 2.6, 2.2, 2.8)], seg=32, sub=5)]
arm = fuse('armR', ab_, voxel=.5 if FAST else .24, relax=3, tris_max=6500, noise_amp=.05, noise_scale=.14, seed=5); mat(arm, m_arm)
attrs(arm, pour=lambda p, n: (n.z - .35) * 1.2 + (p.y + 12.) * .07 + .4 * wave(p.y, .55, 1.) - .25)
fb_ = [loft('fa', [(EL.x, EL.y - 1.5, EL.z, 4.0, 3.9, 2.3), (EL.x, EL.y - 7., EL.z, 4.7, 4.3, 2.6), (EL.x, EL.y - 14., EL.z, 4.1, 3.4, 2.8), (EL.x, EL.y - 20., EL.z, 3.7, 2.6, 3.), (EL.x, EL.y - 23.4, EL.z, 3.6, 2.4, 3.)], seg=32, sub=5),
       loft('ext', [(EL.x + 1.6, EL.y - 3., EL.z + 1.8, 2.6, 2.2, 3.), (EL.x + 1.9, EL.y - 8.5, EL.z + 2.0, 3.1, 2.7, 3.2), (EL.x + 1.3, EL.y - 15., EL.z + 1.3, 2.2, 1.7, 3.)], seg=24, sub=5),
       loft('flex', [(EL.x - 1.5, EL.y - 3.5, EL.z - 1.7, 2.7, 2.3, 3.), (EL.x - 1.8, EL.y - 9.5, EL.z - 1.9, 3.2, 2.7, 3.2), (EL.x - 1.2, EL.y - 16.5, EL.z - 1.2, 2.2, 1.7, 3.)], seg=24, sub=5)]
fore = fuse('foreR', fb_, voxel=.5 if FAST else .24, relax=3, tris_max=5500, noise_amp=.05, noise_scale=.14, seed=6); mat(fore, m_arm)
attrs(fore, pour=lambda p, n: (n.z - .55) * 1.2 + (p.y - EL.y + 5.) * .16 - .25)
# (glaze that hung from the arm in tears as it was fired stood out like nails as soon as the arm moved: his tears are in the glaze now, not on it)
part('armR', arm, SH, 'torso', tip=(0, 0, -26.), xform=XA, extra=[rim('re', EL + Vector((0, 3.2, 0)), (0, 1, 0), 4.5, 4.4, .75), coal('ce', EL, 3.6, 84)])
part('foreR', fore, SH + Vector((0, 0, -26.)), 'armR', tip=(0, 0, -24.), xform=XA, extra=[rim('rf', EL + Vector((0, -2.6, 0)), (0, 1, 0), 4.5, 4.4, .75), rim('rw', WR + Vector((0, 1.6, 0)), (0, 1, 0), 3.9, 2.9, .55), coal('cw', WR, 2.7, 85, (1.2, 1., .85))]); tick('arm')
FING = [(4.05, .0, 1.10, 1.00, 9.2, 6.), (1.35, -.5, 1.14, 1.04, 10.2, 1.5), (-1.35, -.1, 1.08, .98, 9.5, -4.), (-3.95, .7, .95, .88, 7.9, -11.)]   # each finger: across the knuckles, along, half-width, half-thickness, length, splay
palm = loft('palm', [(WR.x, WR.y + 1.2, WR.z, 3.9, 2.6, 2.6), (WR.x, WR.y - 2.5, WR.z, 5.0, 2.2, 3.6), (WR.x - .1, WR.y - 6.5, WR.z + .15, 5.6, 1.85, 4.2), (WR.x - .1, KN.y + .4, KN.z, 5.5, 1.55, 4.2)], seg=44, sub=6)
mound = sculpt('mound', [(WR.x + 3.5, WR.y - 3.6, WR.z - 1.2, 2.5, 3.9, 1.6), (WR.x - 3.4, WR.y - 5., WR.z - 1.1, 1.8, 4.6, 1.3)] +                        # the ball of the thumb, the heel of the hand
               [(KN.x + dx, KN.y + dy + .9, KN.z + .75, hw * 1.05, 1.5, .95) for dx, dy, hw, ht, L, fan in FING] +                                # knuckles standing on the back of it
               [(KN.x + dx * .78, KN.y + 4.4, KN.z + .78, .5, 3.6, .6) for dx, dy, hw, ht, L, fan in FING], res=.22, relax=3, melt=.5)                  # and the bones running back from them
hand = join([palm, mound], 'handR'); mat(hand, m_arm); displace_noise(hand, .05, .2, 8)
SEAM = [WR + Vector(v) for v in ((-3.4, -3.2, -4.), (-1.2, -4.6, -4.), (.3, -6.2, -4.), (2.6, -7.4, -4.), (3.9, -9.6, -4.))]            # the mend under the palm that the melt drips from
attrs(hand, soot=lambda p, n: max(0., 1 - (p - SEAM[2]).length / 3.2) * .6 * max(0., -n.z))
hand = join([hand, seam(hand, SEAM, .10, 9, step=.8), seam(hand, [SEAM[1], WR + Vector((-.6, -8.2, -4.)), WR + Vector((-2.4, -10.2, -4.))], .07, 10, step=.8)], 'handR')
rest = lambda p: XA @ Vector(p)
kn = [coal('ck', Vector((KN.x + dx, KN.y + dy + .5, KN.z)), hw * .95, 86 + i) for i, (dx, dy, hw, ht, L, fan) in enumerate(FING)] + [coal('ck', Vector((WR.x + 4.6, WR.y - 2.3, WR.z - .6)), 1.45, 91)]
part('handR', hand, rest(WR), 'foreR', tip=RA @ Vector((0, -11., .3)), xform=XA, extra=kn)
def digit(i, k, d, L0, L1, hw, ht, tipcut):
    """Two pieces, cut square like carved stone. The first (one bone) ends in a hollow, burning break that the collar of the second hides until
    it falls. The second is two bones set in a slight curl, with the crease between them."""
    mid = k + d * L0; tip = mid + d * L1; dn = Vector((0, 0, -1.)); R = lambda c, a, b, n: (*c, hw * a, ht * b, n)
    a = loft(f'f{i}a', [R(k - d * .5, 1.07, 1.08, 4.), R(k + d * L0 * .28, .95, .93, 5.), R(k + d * L0 * .72, .93, .91, 5.), R(mid - d * .1, 1.0, .99, 4.5)], seg=24, sub=4); mat(a, m_arm); displace_noise(a, .03, .3, 10 + i)
    a = hollow(a, mid - d * .35, d, hw * .86, 1.7, 70 + i * 3, coal=.62)
    j = mid + d * L1 * .52 + dn * .18                                                                # the crease of the last joint
    b = loft(f'f{i}b', [R(mid - d * .75, 1.12, 1.12, 3.6), R(mid + d * .45, 1.04, 1.03, 4.2), R(mid + d * L1 * .26, .91, .87, 5.), R(j - d * .45, .93, .88, 4.6), R(j, .85, .79, 4.2), R(j + d * .45 + dn * .05, .92, .86, 4.6),
                       R(tip - d * L1 * .20 + dn * .50, .86, .76, 5.), R(tip - d * .55 + dn * .72, .74, .58, 4.)], seg=24, sub=4)
    mat(b, m_arm); displace_noise(b, .03, .3, 20 + i)
    if tipcut == 'hollow': b = hollow(b, tip - d * .8 + dn * .6, d, hw * .60, 1.3, 40 + i)                 # (a bigger break than this took the whole piece)
    elif tipcut: cut(b, xf(blob('c', .8, 2, .3, 1.5, 44 + i), loc=tip + Vector(tipcut)))
    for o in (a, b): attrs(o, soot=lambda p, n: max(0., 1 - (p - mid).length / 1.6) * .5)
    part(f'f{i}a', a, rest(k), 'handR', tip=RA @ (d * L0), xform=XA); part(f'f{i}b', b, rest(mid), f'f{i}a', tip=RA @ (tip + dn * .72 - mid), xform=XA)
tb = Vector((WR.x + 5.0, WR.y - 2.6, WR.z - .7)); td = Vector((.66, -.72, -.22)).normalized()
digit(0, tb, td, 4.4, 3.8, 1.50, 1.36, 'hollow')                                                                             # the thumb lost its tip long ago
for i, (dx, dy, hw, ht, L, fan) in enumerate(FING, 1):
    digit(i, Vector((KN.x + dx, KN.y + dy, KN.z)), Vector((math.sin(math.radians(fan)), -math.cos(math.radians(fan)), 0.)), L * .45, L * .55, hw, ht, (.5, .3, -.9) if i == 3 else None)
tick('hand')

# ------------------------------------------------------------------ the other arm: a stump (modelled lifted out to his left)
qs = SD.to_track_quat('Y', 'Z').to_euler()
st = sculpt('armL', [(*(SHL + SD * 2.2 + Vector((0, 0, .8))), 6.8, 7.2, 6.2), (*(SHL + SD * 11. + Vector((0, -.6, 1.0))), 4.2, 9.5, 3.7, tuple(qs)), (*(SHL + SD * 11.5 + Vector((0, .5, -1.2))), 4.7, 10.5, 3.5, tuple(qs)), (*(SHL + SD * 21.), 4.3, 4.3, 4.1)],
            res=.4, relax=5, tris_max=5000, noise_amp=.07, noise_scale=.14, seed=7, melt=.4)
mat(st, m_stump); st = hollow(st, SHL + SD * 17.5, SD, 4.2, 9., 51, coal=.45)
attrs(st, pour=lambda p, n: (n.z - .3) * 3. - (p - SHL).length * .22 + 1.6, soot=lambda p, n: max(0., 1 - (p - SHL - SD * 16.).length / 6.) * .7, hot=lambda p, n: max(0., 1 - (p - SHL - SD * 15.).length / 5.))
part('armL', st, SHL, 'torso', tip=(0, 0, -17.5), xform=XL); tick('stump')

for o, *_ in PARTS.values():
    for sl in o.material_slots:
        if sl.material == m_cut: sl.material = m_brk
        if sl.material == m_hole: sl.material = m_in
print('tris', sum(tris(o) for o, *_ in PARTS.values()), {n: tris(v[0]) for n, v in PARTS.items()}); sys.stdout.flush()


# ------------------------------------------------------------------ the skeleton, for the game and for the fight
def g(v): return [round(float(v[0]), 3) + 0., round(float(v[2]), 3) + 0., round(float(-v[1]), 3) + 0.]             # Blender (x, y, z) -> game (x, z, -y)
def poses_js(): return 'export const POSES = ' + json.dumps({k: game_pose(pose(k)) for k in ('sleep', 'reach', 'grab')}).replace('"', '') .replace('}, ', '},\n  ').replace('{sleep', '{\n  sleep').replace('}}', '},\n}') + ';'
def write_poses():
    """Only the poses, into the rig file as it stands (works with --fast: the pivots do not depend on how fine the meshes are)."""
    f = os.path.join(REPO, 'src', 'colossus_rig.js'); js = open(f).read(); i = js.index('export const POSES = '); open(f, 'w').write(js[:i] + poses_js() + '\n'); print('poses written')
def write_rig():
    HP = dict(torso=400, hips=1, head=120, fire=60, shellA=40, shellB=40, armR=1, foreR=1, handR=80, armL=40, plateA=30, plateB=30, plateC=30, heart=120)
    rows = []
    for n, (o, pv, par, tip) in PARTS.items():
        lo, hi = BOX[n][0] - np.array(pv[:]), BOX[n][1] - np.array(pv[:]); r2 = lambda x: round(float(x), 2) + 0.
        rows.append(dict(name=n, parent=par, pos=g(pv - (PARTS[par][1] if par else Vector())), hp=HP.get(n, 24), min=[r2(lo[0]), r2(lo[2]), r2(-hi[1])], max=[r2(hi[0]), r2(hi[2]), r2(-lo[1])], tip=None if tip is None else g(tip), tris=tris(o)))
    js = ['// Generated by art/colossus.py --rig: do not edit by hand. The Maker\'s skeleton in the rest pose (arms straight down, palm to the front).',
          '// Game axes, metres, relative to the parent\'s pivot. min/max: the part\'s box about its pivot. tip: from the pivot to the far end of a limb.',
          f'// The mend under the palm that the melt drips from is at {g(RA @ (SEAM[2] - WR))} in handR. The fire shows through the head at about {g(BRK)} in head.',
          'export const COLOSSUS = [']
    js += ['  ' + json.dumps(r).replace('"name"', 'name').replace('"parent"', 'parent').replace('"pos"', 'pos').replace('"hp"', 'hp').replace('"min"', 'min').replace('"max"', 'max').replace('"tip"', 'tip').replace('"tris"', 'tris').replace('"', "'") + ',' for r in rows]
    js += ['];', '// Poses worked out with the model (art/colossus.py pose()): rotation of each part about its pivot, radians, for object.rotation.set(x, y, z).',
           '// sleep: as the last level finds him. reach: the concept picture. grab: his hand hung over the whole plate.',
           poses_js(), '']
    open(os.path.join(REPO, 'src', 'colossus_rig.js'), 'w').write('\n'.join(js))
    spec = json.load(open(RIG)); spec['colossus'] = dict(scale=1, hp=400, radius=30, boss=1, parts=[dict(name=r['name'], parent=r['parent'], pos=r['pos'], hp=r['hp'], flags={}, min=r['min'], max=r['max'], tris=r['tris'], tip=r['tip']) for r in rows])
    json.dump(spec, open(RIG, 'w'), indent=1); print('rig written:', len(rows), 'parts')


# ------------------------------------------------------------------ look: pose him over the terrace and photograph him from the player's eyes
def basis(along, front):
    """World axes of a limb whose rest runs along -Z with its front to -Y."""
    z = -Vector(along).normalized(); y = -Vector(front); y = (y - z * y.dot(z)).normalized(); return Matrix((y.cross(z), y, z)).transposed()
def fk(root, local):
    """World matrix of every part from the root's and a rotation per part about its pivot, as the game does it."""
    W = {}
    for n, (o, pv, par, tip) in PARTS.items():
        R = local.get(n, Matrix.Identity(3)).to_4x4(); W[n] = (W[par] if par else root) @ Matrix.Translation(pv) @ R @ Matrix.Translation(-pv)
    return W


ROOT = Matrix.Translation((0, 34.6, -15.5))              # where he stands in the last level: Blender axes, the plate's floor at the origin
def pose(kind):
    """Rotation of every part that moves, about its pivot, for a named pose.
    sleep: as the level finds him, bowed over the terrace, his hand standing on its fingertips round the far rim of the plate.
    reach: the concept picture, the open hand coming at the player from the left. grab: the hand hung over the whole plate."""
    Rx = lambda a: Matrix.Rotation(math.radians(a), 3, 'X'); Ry = lambda a: Matrix.Rotation(math.radians(a), 3, 'Y'); Rz = lambda a: Matrix.Rotation(math.radians(a), 3, 'Z')
    if kind == 'sleep': L = {'torso': Rx(9), 'head': Rz(6) @ Rx(28)}
    else: L = {'torso': Rz(8) @ Rx(15), 'head': Rz(-10) @ Rx(22), 'armL': Ry(-104) @ Rx(-12)}
    L['hips'] = L['torso'].inverted(); W = fk(ROOT, L); S_ = W['torso'] @ SH
    Wr, pc, pole, down = {'sleep': ((-8.3, 24.6, 10.2), (-6.8, 20., 8.95), (-.85, .2, .5), (0, -.25, -1.)), 'grab': ((-6., 5., 10.), (1.5, -.5, 7.), (-1., .1, .55), (.08, -.22, -1.)),
                          'reach': ((-11.5, 15.5, 11.5), (-6.2, 7.2, 8.6), (-1., .1, .55), (.25, -.62, -.75))}[kind]
    Wr, pc, pole, down = Vector(Wr), Vector(pc), Vector(pole), Vector(down); d = (Wr - S_).length; al = (Wr - S_) / d
    a = (26. ** 2 - 24. ** 2 + d * d) / (2 * d); pole = (pole - al * pole.dot(al)).normalized(); E_ = S_ + al * a + pole * math.sqrt(max(0., 26. ** 2 - a * a))
    Tw = W['torso'].to_3x3(); Ma = basis(E_ - S_, Vector((0, -1, -.3))); Mf = basis(Wr - E_, down); Mh = basis(pc - Wr, down)
    L['armR'] = Tw.inverted() @ Ma; L['foreR'] = Ma.inverted() @ Mf; L['handR'] = Mf.inverted() @ Mh
    if kind == 'sleep':                                    # the hand stands on its fingertips over the terrace like a cage, the palm seven metres up
        for i, sp, c in zip(range(1, 5), (-20, -6, 7, 22), (-40, -44, -42, -36)): L[f'f{i}a'] = Ry(sp) @ Rx(c); L[f'f{i}b'] = Rx(-36)
        L['f0a'] = Ry(-38) @ Rx(-30); L['f0b'] = Rx(-28)
    else:
        for i, sp in zip(range(1, 5), (-12, -3, 6, 15)): L[f'f{i}a'] = Ry(sp) @ Rx(-10 - 4 * i); L[f'f{i}b'] = Rx(-24 - 3 * i)
        L['f0a'] = Ry(-22) @ Rx(-8); L['f0b'] = Rx(-18)
    return L
def game_pose(L):
    """The same rotations as the game wants them: Euler angles in three.js's XYZ order, in game axes."""
    C = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0))); out = {}
    for n, M in L.items():
        G_ = C @ M.to_3x3() @ C.transposed(); out[n] = [round(math.atan2(-G_[1][2], G_[2][2]), 4) + 0., round(math.asin(max(-1., min(1., G_[0][2]))), 4) + 0., round(math.atan2(-G_[0][1], G_[0][0]), 4) + 0.]
    return out


def look():
    kind = 'sleep' if '--sleep' in sys.argv else 'grab' if '--grab' in sys.argv else 'reach'; W = fk(ROOT, pose(kind))
    for n, (o, *_) in PARTS.items(): o.matrix_world = W[n]
    if CLAY:
        c = bpy.data.materials.new('clay'); c.use_nodes = True; c.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.62, .60, .56, 1)
        for o, *_ in PARTS.values(): mat(o, c)
    else: B.neutral()
    studio(ground=False, res=(1040, 960), exposure=0., light=dict(sun_dir=(-.826, -.516, .225), sun_strength=5.2, sun_color=(1., .47, .17), sky_strength=.16, sun_angle=2.5))
    def flat(name, col, rough): m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; return m
    bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=96, radius=16.); fl = new_obj('floor', bm); fl.data.materials.append(flat('fl', (.60, .56, .50), .35))
    bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=96, radius=8.2); pl = new_obj('plate', bm); pl.location = (0, 0, .02); pl.data.materials.append(flat('pl', (.70, .68, .64), .25))
    rail = lathe('rail', [(15.6, 0), (16., 0), (16., 1.1), (15.6, 1.1)], 96); rail.data.materials.append(fl.data.materials[0])
    bpy.ops.mesh.primitive_plane_add(size=6000, location=(0, 0, -70)); bpy.context.object.data.materials.append(flat('sea', (.02, .04, .08), .12))
    views = [v for v in 'abcxy' if '--' + v in sys.argv] or list('abc'); sc = bpy.context.scene; pre = f'{TMP}/colossus_{"clay_" if CLAY else ""}'
    for tag, at in (('a', (0, 20., 12.)), ('b', (0, 20., 2.5)), ('c', (-14., 8., 9.))):          # from the player's eyes, as wide as the headset
        if tag not in views: continue
        co = camera((0, -3.4, 1.62), at, 10.8); co.data.sensor_fit = 'VERTICAL'; co.data.sensor_height = 24.; co.data.clip_end = 5000; render(pre + tag + '.png', 20 if CLAY else 36)
    sc.render.resolution_x, sc.render.resolution_y = 900, 900
    for tag, eye, at in (('x', (75, -95, 30), (0, 22, 2)), ('y', (-60, -80, 8), (-4, 22, 6))):   # from outside, to check the figure and the pose
        if tag not in views: continue
        co = camera(eye, at, 30); co.data.clip_end = 5000; render(pre + tag + '.png', 14 if CLAY else 28)


def bake():
    """Unwrap, bake and ship. The hand, the head and the chest are what the player has in front of their face: they get the texels; the skirt gets few."""
    WT = dict(handR=2.0, head=1.6, shellA=1.6, shellB=1.6, fire=1.2, heart=1.2, plateA=1.5, plateB=1.5, plateC=1.5, hips=.42, armL=.8)
    C.spec = dict(parts=[dict(name=n) for n in PARTS]); C.world = {n: v[1] for n, v in PARTS.items()}
    for n, (o, pv, par, tip) in PARTS.items(): o.data.transform(Matrix.Translation(-pv)); C.part(n, o)
    objs = C.objs()
    for o in objs: triangulate(o)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=.6); sw = new_obj('_swatch', bm); sw.location = (0, 0, -90); sw.data.materials.append(m_brk); attrs(sw); triangulate(sw)
    al = objs + [sw]; tick('bake: %d tris' % sum(tris(o) for o in al))
    B.unwrap(al, angle=66., weights={n: WT.get(n, 2.0 if n[0] == 'f' and n != 'fire' else 1.) for n in PARTS}); tick('unwrapped')
    B.bake_util(al, scale=S * .6); tick('wear maps'); B.bake(al, 4); tick('baked'); B.save(OUT, ktx=True)
    uvs = np.array([d.uv[:] for d in sw.data.uv_layers['atlas'].data]).mean(0); bpy.data.objects.remove(sw, do_unlink=True)
    export_kmesh(f'{OUT}/colossus.kmesh', objs, meta={'swatch': [round(float(uvs[0]), 5), round(1 - float(uvs[1]), 5)]}); tick('shipped'); B.preview(objs)
    studio(); frame(objs, 18, 6, lens=50); render(TMP + '/colossus_bake.png', 32)


if '--poses' in sys.argv: write_poses()
elif RIGONLY: write_rig()
elif LOOK or CLAY: look()
else: bake()
