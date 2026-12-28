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

LOOK = '--look' in sys.argv; CLAY = '--clay' in sys.argv; RIGONLY = '--rig' in sys.argv; T0 = time.time()
def tick(s): print(f'[{time.time() - T0:6.1f}s] {s}'); sys.stdout.flush()
reset(40); B = Baker('colossus', 2048); U = B.util
S = 26.                                                                     # feature scale against a pot one metre tall: craze cells near a metre across
SH = Vector((-20., 0., 22.)); SHL = Vector((20., 0., 22.)); HEAD = Vector((0., -1., 27.))
RA = Matrix(((-1, 0, 0), (0, 0, 1), (0, 1, 0)))                             # the arm as modelled (out in front, palm down) -> as rigged (down, palm forward)
SD = Vector((.80, -.30, .52)).normalized(); RL = SD.rotation_difference(Vector((0, 0, -1))).to_matrix()    # the stump as modelled (lifted) -> down
white = dict(body=(.60, .54, .47), glaze=(.83, .79, .70), glaze_attr='glaze', soot_attr='soot', drip=.05, drip_scale=8., craze=24., craze_stain=.85, craze_cover=.12, craze_w=.045, wear=.8, grime=.6,
             rings=0., gloss=.07, gold_attr='gold', crack=2.6, speck=.6, scale=S, pour_attr='pour', pour_k=(5.4, 4.0, 1.55), pour_drip=.06)
m_out = mats.ceramic('co_out', U, hot_attr=None, crack_seed=3., **white)
m_arm = mats.ceramic('co_arm', U, hot_attr=None, crack_seed=5., frame=RA.transposed().to_euler('XYZ'), **white)
m_stump = mats.ceramic('co_stump', U, hot_attr=None, crack_seed=7., frame=RL.transposed().to_euler('XYZ'), **white)
m_in = mats.ceramic('co_in', U, body=(.085, .06, .05), glaze_attr=None, glazed=0., rings=30., grime=.6, hot_attr='hot', skin=0., scale=S)
m_brk = mats.ceramic('co_break', U, body=(.64, .58, .50), glaze_attr=None, glazed=0., rings=0., grime=.3, hot_attr='hot', skin=0., speck=1., scale=S)
m_lava = mats.lava('co_lava', U, crust=.42, scale=S * .16); m_coal = mats.lava('co_coal', U, crust=1.0, scale=S * .07, gain=.8)
m_blue = mats.ceramic('co_blue', U, body=(.60, .54, .47), glaze=(.030, .050, .30), glaze_thin=(.10, .20, .62), glaze_deep=(.010, .014, .10), glaze_attr=None, glazed=1., craze=0., craze_stain=0., rings=0., gloss=.05, hot_attr=None, scale=S)
m_gold = mats.simple('co_gold', U, base=(.95, .66, .22), rough=.30, metal=1., grime=.25, wear=.2, scale=S)
m_cut = bpy.data.materials.new('co_cut'); m_hole = bpy.data.materials.new('co_hole')


def attrs(o, glaze=lambda p, n: 1., soot=lambda p, n: 0., hot=lambda p, n: 0., gold=lambda p, n: 1., pour=lambda p, n: -1.):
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
        for i in range(n): path.append(a.lerp(b, i / n) + side * R.uniform(-.22, .22) * step)
    path.append(P[-1]); out = []
    for p in path:
        ok, co, no, _ = on.closest_point_on_mesh(p); out.append((*(co + no * (lift + r * .25)), r * R.uniform(.75, 1.2)))
    o = tube('seam', out, seg=6, sub=len(out) * 2); mat(o, m_gold); attrs(o); return o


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
T = [(0, 1., 14.5, 13.8, 8.6, 10.5), (0, 5.2, 16., 13.4, 5., 10.5), (0, .5, 22.4, 15.6, 6.2, 3.3), (0, 1., 25.8, 5.2, 5.4, 3.4),
     (0, -1.2, 6.5, 9.3, 6.7, 7.6), (0, 0, -.6, 9.3, 9.0, 8.0), (0, -6.3, -.4, 4.8, 2.4, 3.0)]
for s_ in (-1, 1):
    T += [(s_ * 7.5, -6.9, 17.3, 7.7, 4.0, 5.5, (.10, 0, s_ * .20)),                                 # the breast, a slab each side
          (s_ * 8.7, 2.6, 24.5, 8.7, 5., 3.2, (0, -s_ * .36, 0)), (s_ * 16.6, .4, 21.3, 5.0, 5.6, 5.0),      # shoulders sloping up to the neck
          (s_ * 12.5, 3., 12.4, 4.8, 6.4, 8.6, (0, s_ * .18, 0)),                                   # the back narrowing to the waist
          (s_ * 9.7, -3.6, 9.0, 3.3, 4.4, 2.2, (0, s_ * .5, 0)), (s_ * 9.2, -3.4, 5.6, 3.1, 4.4, 2.1, (0, s_ * .5, 0)), (s_ * 8.3, -2.6, 1.8, 3.2, 5., 3.6)]
    for z, y, w, h in ((10.3, -7.9, 2.9, 1.9), (6.5, -8.3, 2.9, 1.8), (2.8, -8.1, 2.8, 1.8)): T += [(s_ * 3.0, y, z, w, 1.9, h)]   # the belly, in three courses
T += [(0, -11.2, 17.2, -1.1, 1.8, 5.4), (0, -10.3, 6.4, -.5, 1.3, 6.2)]                              # the furrow down the middle
torso = sculpt('torso', T, res=.5, relax=5, tris_max=22000, noise_amp=.08, noise_scale=.12, seed=3, melt=.35); mat(torso, m_out); tick('torso')
# the fire in his chest, behind three sherds that were broken once and put back with gold
HEART = Vector((0., -7.4, 15.4)); cap = dup(torso, 'cap'); cut(cap, xf(blob('c', 6.3, 3, .10, .25, 61, scale=(1., .85, 1.05)), loc=HEART + Vector((0, -2.2, 0))), op='INTERSECT')
cut(torso, xf(blob('c', 5.6, 3, .14, .3, 62, scale=(1., .95, 1.05)), loc=HEART + Vector((0, -1.6, 0))), m_hole)
c1, n1 = HEART + Vector((.9, 0, 0)), Vector((1., 0, .14)); c2, n2 = HEART + Vector((0, 0, -.4)), Vector((-.10, 0, 1.))
pA = dup(cap, 'plateA'); cut(pA, half(c1, n1)); pB = dup(cap, 'plateB'); cut(pB, half(c1, -n1)); cut(pB, half(c2, -n2)); pC = cap; cut(pC, half(c1, -n1)); cut(pC, half(c2, n2))
tongue = lambda p: 17.2 - 8.5 * wave(math.atan2(p.x, -p.y), 5.5, .8) - 4.5 * wave(math.atan2(p.x, -p.y), 9., 2.1) - 1.2 * math.sin(p.x * .5)
pour_t = lambda p, n: (p.z - tongue(p)) / 2.2 + max(0., n.z) * 1.2
for nm, o in (('plateA', pA), ('plateB', pB), ('plateC', pC)):
    mat(o, m_out, m_cut); v = [w.co for w in o.data.vertices]; c = sum(v, Vector()) / len(v)
    for w in o.data.vertices: w.co = c + (w.co - c) * .965 + Vector((0, -.22, 0))
    attrs(o, pour=pour_t)
sm = [seam(torso, [c1 + Vector((n1.z * -t, -6, t)) for t in (-6.2, -3, 0, 3, 6.4)], .16, 1, lift=.2), seam(torso, [c2 + Vector((t, -6, t * .10)) for t in (.9, 3.4, 6.3)], .15, 2, lift=.2)]
sm += [seam(torso, [HEART + Vector((math.sin(a) * 6.1, -6, math.cos(a) * 6.3)) for a in [i / 14 * TAU for i in range(15)]], .17, 3)]
sm += [seam(torso, p, .15, 4 + i) for i, p in enumerate(([(-6.2, -9, 15.4), (-10.5, -8, 12.2), (-12.8, -6, 7.2), (-11.4, -6, 2.5)], [(5.4, -9, 12.), (7.2, -9, 7.5), (4.4, -9, 3.2), (5.6, -9, -1.)], [(3.6, -9, 20.8), (9.5, -8, 23.), (15.2, -4, 24.6)]))]
attrs(torso, pour=pour_t, soot=lambda p, n: max(0., 1 - (p - HEART).length / 7.) * .8, hot=lambda p, n: max(0., 1 - (p - HEART).length / 6.))
sm += [coal('cs', SH + Vector((1.2, 0, -.3)), 6.0, 81), coal('cs', SHL + Vector((-1.2, 0, -.3)), 6.0, 82), coal('cn', HEAD + Vector((0, 0, .4)), 4.5, 83), rim('rn', (0, 1., 27.3), (0, 0, 1), 5.5, 5.7, .7)]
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
arm = sculpt('armR', [(SH.x - .6, -2.2, SH.z + 1.2, 7., 7.6, 6.6), (SH.x + .6, -13., SH.z + 1.7, 4.6, 8.4, 4.4), (SH.x - .4, -12.5, SH.z - 1.9, 4.6, 9.6, 4.2), (SH.x, -20.8, SH.z, 4.0, 4.6, 3.9)],
             res=.4, relax=5, tris_max=5500, noise_amp=.07, noise_scale=.14, seed=5, melt=.4); mat(arm, m_arm)
attrs(arm, pour=lambda p, n: (n.z - .15) * 3. + (p.y + 9.) * .12 + 1.2 * wave(p.y, .55, 1.) - .6)
fore = sculpt('foreR', [(EL.x - .8, EL.y - 8.2, EL.z + .9, 4.5, 7.4, 4.3), (EL.x + .9, EL.y - 9., EL.z - .9, 4.3, 7.8, 4.1), (EL.x, EL.y - 16.5, EL.z, 3.9, 6., 3.2), (EL.x, EL.y - 21., EL.z, 3.7, 2.8, 2.6)],
              res=.4, relax=5, tris_max=4500, noise_amp=.07, noise_scale=.14, seed=6, melt=.4); mat(fore, m_arm)
attrs(fore, pour=lambda p, n: (n.z - .3) * 3. + (p.y - EL.y + 9.) * .35 - .4)
d1 = drips('dr', [(SH.x - 3.6, -5., 17.6, 5.2, .30), (SH.x + 1.8, -8.5, 17.9, 7.5, .34), (SH.x - 2.2, -12.5, 17.6, 4.2, .26), (SH.x + 2.9, -15.5, 18.2, 6.2, .30), (SH.x - .6, -19., 18.6, 3.4, .24)])
d2 = drips('dr', [(EL.x + 1.6, EL.y - 5.5, 17.8, 5.6, .30), (EL.x - 2.4, EL.y - 8.5, 17.9, 3.6, .25), (EL.x + .4, EL.y - 11.5, 18.4, 4.6, .26)])
part('armR', arm, SH, 'torso', tip=(0, 0, -26.), xform=XA, extra=[d1, rim('re', EL + Vector((0, 3.2, 0)), (0, 1, 0), 4.5, 4.4, .75), coal('ce', EL, 3.9, 84)])
part('foreR', fore, SH + Vector((0, 0, -26.)), 'armR', tip=(0, 0, -24.), xform=XA, extra=[d2, rim('rf', EL + Vector((0, -2.6, 0)), (0, 1, 0), 4.5, 4.4, .75), rim('rw', WR + Vector((0, 1.6, 0)), (0, 1, 0), 3.9, 2.9, .55), coal('cw', WR, 2.7, 85, (1.2, 1., .85))]); tick('arm')
FING = [(3.95, .0, 1.28, 1.20, 8.6, 5.), (1.30, -.5, 1.33, 1.26, 9.6, 1.), (-1.35, -.1, 1.26, 1.18, 8.9, -4.), (-3.85, .7, 1.10, 1.04, 7.5, -10.)]
palm = loft('palm', [(WR.x, WR.y + 1.2, WR.z, 3.9, 2.7, 2.5), (WR.x, WR.y - 2.5, WR.z, 5.1, 2.35, 3.), (WR.x - .1, WR.y - 6.5, WR.z + .15, 5.7, 2.05, 3.3), (WR.x - .1, KN.y, KN.z, 5.6, 1.8, 3.3)], seg=40, sub=6)
mound = sculpt('mound', [(WR.x + 3.5, WR.y - 3.4, WR.z - 1.3, 2.6, 3.7, 1.7), (WR.x - 3.3, WR.y - 5., WR.z - 1.2, 1.9, 4.4, 1.4)], res=.3, relax=4)
hand = join([palm, mound], 'handR'); mat(hand, m_arm); displace_noise(hand, .05, .2, 8)
SEAM = [WR + Vector(v) for v in ((-3.4, -3.2, -4.), (-1.2, -4.6, -4.), (.3, -6.2, -4.), (2.6, -7.4, -4.), (3.9, -9.6, -4.))]            # the mend under the palm that the melt drips from
attrs(hand, soot=lambda p, n: max(0., 1 - (p - SEAM[2]).length / 3.2) * .6 * max(0., -n.z))
hand = join([hand, seam(hand, SEAM, .20, 9, step=.8), seam(hand, [SEAM[1], WR + Vector((-.6, -8.2, -4.)), WR + Vector((-2.4, -10.2, -4.))], .13, 10, step=.8)], 'handR')
rest = lambda p: XA @ Vector(p)
kn = [coal('ck', Vector((KN.x + dx, KN.y + dy + .5, KN.z)), hw * .95, 86 + i) for i, (dx, dy, hw, ht, L, fan) in enumerate(FING)] + [coal('ck', Vector((WR.x + 4.6, WR.y - 2.3, WR.z - .6)), 1.45, 91)]
part('handR', hand, rest(WR), 'foreR', tip=RA @ Vector((0, -11., .3)), xform=XA, extra=kn)
def digit(i, k, d, L0, L1, hw, ht, tipcut):
    """Two pieces: the first ends in a hollow, burning break that the collar of the second hides until it falls."""
    mid = k + d * L0; tip = mid + d * L1
    a = loft(f'f{i}a', [(*(k - d * .4), hw, ht, 3.2), (*(k + d * L0 * .4), hw * .96, ht * .96, 3.4), (*(mid - d * .1), hw * .98, ht * .98, 3.2)], seg=20, sub=4); mat(a, m_arm); displace_noise(a, .035, .3, 10 + i)
    a = hollow(a, mid - d * .35, d, hw * .86, 1.7, 70 + i * 3, coal=.62)
    b = loft(f'f{i}b', [(*(mid - d * .75), hw * 1.10, ht * 1.10, 3.), (*(mid + d * .5), hw * 1.06, ht * 1.06, 3.2), (*(mid + d * L1 * .45), hw * .90, ht * .88, 3.5), (*(tip - d * 1.6), hw * .90, ht * .84, 3.2), (*(tip - d * .5), hw * .78, ht * .66, 3.)], seg=20, sub=4)
    mat(b, m_arm); displace_noise(b, .035, .3, 20 + i)
    if tipcut == 'hollow': b = hollow(b, tip - d * 1.5, d, hw * .95, 2.5, 40 + i)
    elif tipcut: cut(b, xf(blob('c', .8, 2, .3, 1.5, 44 + i), loc=tip + Vector(tipcut)))
    for o in (a, b): attrs(o, soot=lambda p, n: max(0., 1 - (p - mid).length / 1.6) * .5)
    part(f'f{i}a', a, rest(k), 'handR', tip=RA @ (d * L0), xform=XA); part(f'f{i}b', b, rest(mid), f'f{i}a', tip=RA @ (d * L1), xform=XA)
tb = Vector((WR.x + 5.0, WR.y - 2.6, WR.z - .7)); td = Vector((.66, -.72, -.22)).normalized()
digit(0, tb, td, 4.6, 3.6, 1.62, 1.48, 'hollow')                                                                             # the thumb lost its tip long ago
for i, (dx, dy, hw, ht, L, fan) in enumerate(FING, 1):
    digit(i, Vector((KN.x + dx, KN.y + dy, KN.z)), Vector((math.sin(math.radians(fan)), -math.cos(math.radians(fan)), 0.)), L * .56, L * .44, hw, ht, (.5, .3, -.9) if i == 3 else None)
tick('hand')

# ------------------------------------------------------------------ the other arm: a stump (modelled lifted out to his left)
st = sculpt('armL', [(*(SHL + SD * 2.2 + Vector((0, 0, .8))), 7., 7.4, 6.6)] + [(*(SHL + SD * t), r, r, r) for t, r in ((9., 5.0), (14., 4.9), (19., 4.7), (23., 4.6))], res=.4, relax=5, tris_max=5000, noise_amp=.07, noise_scale=.14, seed=7, melt=.4)
mat(st, m_stump); st = hollow(st, SHL + SD * 17.5, SD, 4.2, 9., 51, coal=.45)
attrs(st, pour=lambda p, n: (n.z - .1) * 3. - (p - SHL).length * .16 + 1.4, soot=lambda p, n: max(0., 1 - (p - SHL - SD * 16.).length / 6.) * .7, hot=lambda p, n: max(0., 1 - (p - SHL - SD * 15.).length / 5.))
part('armL', st, SHL, 'torso', tip=(0, 0, -17.5), xform=XL); tick('stump')

for o, *_ in PARTS.values():
    for sl in o.material_slots:
        if sl.material == m_cut: sl.material = m_brk
        if sl.material == m_hole: sl.material = m_in
print('tris', sum(tris(o) for o, *_ in PARTS.values()), {n: tris(v[0]) for n, v in PARTS.items()}); sys.stdout.flush()


# ------------------------------------------------------------------ the skeleton, for the game and for the fight
def g(v): return [round(float(v[0]), 3) + 0., round(float(v[2]), 3) + 0., round(float(-v[1]), 3) + 0.]             # Blender (x, y, z) -> game (x, z, -y)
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
    js += ['];', '']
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


def look():
    Rx = lambda a: Matrix.Rotation(math.radians(a), 3, 'X'); Ry = lambda a: Matrix.Rotation(math.radians(a), 3, 'Y'); Rz = lambda a: Matrix.Rotation(math.radians(a), 3, 'Z')
    root = Matrix.Translation((0, 34.6, -15.5)); L = {'torso': Rz(8) @ Rx(15), 'head': Rz(-10) @ Rx(22), 'armL': Ry(-104) @ Rx(-12)}
    L['hips'] = L['torso'].inverted()
    # the grab: his hand hangs over the whole plate, palm down, elbow out
    W = fk(root, L); S_ = W['torso'] @ SH; Wr = Vector((-6., 5., 10.)); pc = Vector((1.5, -.5, 7.)); d = (Wr - S_).length; al = (Wr - S_) / d
    a = (26. ** 2 - 24. ** 2 + d * d) / (2 * d); pole = Vector((-1., .1, .55)); pole = (pole - al * pole.dot(al)).normalized(); E_ = S_ + al * a + pole * math.sqrt(max(0., 26. ** 2 - a * a))
    Tw = W['torso'].to_3x3(); down = Vector((.08, -.22, -1.))
    Ma = basis(E_ - S_, Vector((0, -1, -.3))); Mf = basis(Wr - E_, down); Mh = basis(pc - Wr, down)
    L['armR'] = Tw.inverted() @ Ma; L['foreR'] = Ma.inverted() @ Mf; L['handR'] = Mf.inverted() @ Mh
    for i, sp in zip(range(1, 5), (-9, -2, 5, 13)):
        L[f'f{i}a'] = Rz(0) @ Ry(sp) @ Rx(-14 - 3 * i); L[f'f{i}b'] = Rx(-26)
    L['f0a'] = Ry(-16) @ Rx(-6); L['f0b'] = Rx(-14)
    W = fk(root, L)
    for n, (o, *_) in PARTS.items(): o.matrix_world = W[n]
    if CLAY:
        c = bpy.data.materials.new('clay'); c.use_nodes = True; c.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.62, .60, .56, 1)
        for o, *_ in PARTS.values(): mat(o, c)
    else: B.neutral()
    studio(ground=False, res=(1040, 960), exposure=0., light=dict(sun_dir=(-.86, -.48, .17), sun_strength=4.4, sun_color=(1., .50, .22), sky_strength=.22, sun_angle=2.5))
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


if RIGONLY: write_rig()
elif LOOK or CLAY: look()
