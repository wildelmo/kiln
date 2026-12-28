"""The top of the tower where the last level is fought: the paved terrace the great plate sits on, its parapet broken open toward the giant,
piers with their finials, what fell from the wall, fire bowls at the gap, and two bottle kilns behind the player's shoulders (nothing tall
stands where his hand comes down: front and left are his). Blender axes: x right, y ahead of the player, z up, the plate's floor at 0."""
import sys, math, random, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..')); sys.path.insert(0, os.path.join(HERE, '..', 'harbour'))
import bpy, bmesh
from kit import *
import mats, paint, near
from scenery import Set

Z = -.5                                   # the terrace lies half a metre under the plate's floor, as the old one did (creatures are spawned to that)
R_IN, R_OUT = 7.9, 16.1                   # paving from under the plate's lip to the foot of the parapet
GAP = 21.                                 # the parapet is down this many degrees either side of straight ahead
PIERS = [-38, 38, -66, 66, -94, 94, -122, 122, -150, 150, 180]
KILNS = [(-141., 20.4, 1.0, 3), (129., 20.8, 1.08, 7)]          # bearing, distance, size, seed
WHITE, CLAY, BLUE = near.WHITE, near.CLAY, dict(glaze=(.030, .050, .30), glaze_thin=(.10, .20, .62), glaze_deep=(.010, .014, .10))


def at(b, r, z=0.): b = math.radians(b); return (math.sin(b) * r, math.cos(b) * r, z)       # bearing from straight ahead, clockwise
def bearing(x, y): return math.degrees(math.atan2(x, y))
def ware(S, name, img=None, sc=3., **kw):
    d = dict(body=CLAY, glaze=WHITE, paint=img, glaze_attr=None, glazed=1., hot_attr=None, rings=0., scale=sc, craze=40., grime=.8, wear=.75, speck=.6, skin=0., crack=5.,
             paint_k=(6.6, 4.8, 1.9), craze_cover=.30, craze_stain=.7); d.update(kw); return mats.ceramic(name, S.U, **d)
def broken(S, name, sc=3., body=CLAY): return mats.ceramic(name, S.U, body=body, glaze_attr=None, glazed=0., rings=0., grime=.4, hot_attr=None, skin=0., speck=1., scale=sc)


# ------------------------------------------------------------------ the paving
def paving(S, px):
    """Glazed slabs laid in courses round the plate, every one a little out of true, a course of cobalt among them and a painted border;
    slabs are missing where the wall came down. Each slab is real: its edges catch the low sun and dirt lies in the joints."""
    R = random.Random(5); s = px / (2 * R_OUT); Sh = paint.Sheet(px, px, s, lambda x, y: ((x + R_OUT) * s, (R_OUT - y) * s), 9)
    def ringband(r0, h, kind, n, **kw): L = TAU * r0; paint.band(Sh, lambda x, y: ((r0 + y) * math.cos(x / r0), (r0 + y) * math.sin(x / r0)), L, 0., h, kind, n, **kw)
    radii = np.linspace(R_IN, R_OUT, 10); bm = bmesh.new(); J = .016; D = .022; course = []
    for k in range(9):
        r0, r1 = radii[k], radii[k + 1]; n = round(TAU * (r0 + r1) / 2 / (.98 if k not in (4, 8) else .62)); off = R.random(); blue = k in (4, 8)
        for i in range(n):
            a0, a1 = (i + off) / n * TAU, (i + 1 + off) / n * TAU; am = (a0 + a1) / 2; b = abs((math.degrees(am) + 180) % 360 - 180)           # degrees off straight ahead
            if k >= 6 and b < GAP + 7 and R.random() < (.75 if k == 8 else .45) * (1 - b / (GAP + 7)) + .12: continue                             # torn up where he came through
            if R.random() < .012: continue
            lift = R.gauss(0, .0035) + (.012 if R.random() < .04 else 0.); tx, ty = R.gauss(0, .004), R.gauss(0, .004)
            def P(r, a, top): x, y = math.sin(a) * r, math.cos(a) * r; return (x, y, Z + (lift + tx * (r - (r0 + r1) / 2) + ty * (a - am) * r if top else -D))
            da = J / ((r0 + r1) / 2); T = [[bm.verts.new(P(r, a, True)) for a in (a0 + da, am, a1 - da)] for r in (r0 + J, r1 - J)]
            B = [[bm.verts.new(P(r, a, False)) for a in (a0, am, a1)] for r in (r0, r1)]
            for j in range(2):
                bm.faces.new((T[0][j], T[1][j], T[1][j + 1], T[0][j + 1])); bm.faces.new((B[0][j], T[0][j], T[0][j + 1], B[0][j + 1])); bm.faces.new((T[1][j], B[1][j], B[1][j + 1], T[1][j + 1]))
            bm.faces.new((B[0][0], B[1][0], T[1][0], T[0][0])); bm.faces.new((T[0][2], T[1][2], B[1][2], B[0][2]))
            poly = [(math.sin(a) * r, math.cos(a) * r) for r, aa in ((r0, (a0, am, a1)), (r1, (a1, am, a0))) for a in aa]
            Sh.fill(poly, R.uniform(.66, .92) if blue else R.uniform(0., .09) + (.10 if R.random() < .08 else 0.))
    # a painted border on the course outside the cobalt, and a quiet one near the plate
    ringband(radii[5] + .10, radii[6] - radii[5] - .20, 'lappets', 64, lw=.018); ringband(radii[2] + .12, radii[3] - radii[2] - .24, 'scroll', 13, lw=.020, seed=4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = new_obj('paving', bm)
    # the bed the slabs lie in: it shows in the joints and where slabs are gone
    bed = lathe('bed5', [(R_OUT + .02, Z - D), (R_OUT * .75, Z - D), (R_IN - .1, Z - D)], 96); o = join([o, bed], 'paving')
    for p in o.data.polygons: p.use_smooth = False
    img = paint.to_image('pave_paint', Sh.density())
    mt = ware(S, 'pave', img, sc=3., worn=.35, wet=.6); mb = broken(S, 'pave_bed', body=(.30, .26, .22)); o.data.materials.append(mt); o.data.materials.append(mb)
    for p in o.data.polygons: c = p.center; p.material_index = 1 if c.z < Z - D * .9 and abs(p.normal.z) > .9 else 0
    near.planar(o, 'atlas', R_OUT / .495); near.planar(o, 'paint', R_OUT); uv = o.data.uv_layers['atlas'].data
    for p in o.data.polygons:                                                                 # the bed gets its own place on the sheet (the middle, where the plate is): the slabs lie over it
        if p.material_index == 1:
            for li in p.loop_indices: co = o.data.vertices[o.data.loops[li].vertex_index].co; uv[li].uv = (.5 + co.x * .46 / (2 * R_OUT / .495), .5 + co.y * .46 / (2 * R_OUT / .495))
    S.add(o, own_uv=True); return o


# ------------------------------------------------------------------ the parapet
WALL = [(16.74, Z - .7), (16.74, .36), (16.84, .40), (16.87, .50), (16.79, .575), (16.42, .61), (16.05, .575), (15.97, .50), (16.0, .40), (16.10, .36), (16.10, Z - .03)]


def parapet(S, px=8192):
    """A low wall with a rounded coping. Cobalt was poured along the coping and hangs down its inner face in runs of every length."""
    p = np.asarray(WALL, float); al = near.arclen(p); L = float(al[-1]); C = TAU * 16.42; v = lambda i: L - float(al[i])                # paint runs from the inner foot upward
    bands = [(v(10) + .05, .012, 'rule', 0, {}), (v(10) + .10, .22, 'scales', 300, dict(rows=2, lw=.010)), (v(10) + .36, .012, 'rule', 0, {}),
             (v(10) + .16, v(9) - v(10) - .10, 'drips', 420, dict(seed=3, cap=.10)), (v(9) + .04, v(1) - v(9) - .04, 'solid', 0, dict(a=.9))]
    st = paint.strip(px, C, bands, L)
    m = ware(S, 'wall', paint.to_image('wall_paint', st.density()), sc=3., gold_attr='gold'); mb = broken(S, 'wall_break')
    o = lathe('wall', WALL, 192, uv_scale=1 / L); uv = o.data.uv_layers['paint'].data
    for l in o.data.loops: uv[l.index].uv = (uv[l.index].uv[0], 1 - uv[l.index].uv[1])
    o.data.materials.append(m); o.data.materials.append(mb); smooth(o, math.radians(50))
    # where he came through, and smaller bites elsewhere
    cuts = [(0., 22.6, 7.6, (1.25, 1, 1.6), 1), (58., 16.9, 1.0, (1, 1, 1), 2), (-104., 17.0, .7, (1, 1, 1), 3), (-171., 16.6, 1.2, (1.3, 1, .9), 4), (112., 16.5, .5, (1, 1, 1.4), 5)]
    for b, r, rad, sc, sd in cuts:
        c = blob('c', rad, 4 if rad > 3 else 3, .22, 1.9 / rad if rad < 3 else .55, sd, loc=at(b, r, .2 if rad > 3 else .45), scale=sc); c.data.materials.append(mb); c.data.materials.append(mb); boolean(o, c)
    paint_gold = lambda q, n: 1. if abs(bearing(q.x, q.y) - 58) < 12 or abs(bearing(q.x, q.y) + 104) < 9 else 0.
    from kit import paint as vpaint
    vpaint(o, 'gold', paint_gold); cleanup(o, 1e-3); S.add(o, 1.); return o


def rubble(S):
    """What fell inward when the wall went: lumps of it on the paving, the biggest still wearing their glaze."""
    R = random.Random(21); mb = broken(S, 'rub_break'); mg = ware(S, 'rub_glaze', None, sc=3.); out = []
    spots = [(-17, 14.9, .55), (-12, 13.4, .34), (-8, 15.3, .40), (9, 15.1, .62), (14, 13.9, .30), (18, 15.5, .46), (-20, 15.7, .30), (5, 15.8, .26), (-4, 15.6, .22), (12, 12.6, .20), (-15, 12.4, .18), (21, 14.6, .24),
             (-24, 16.9, .7), (25, 17.0, .6), (-9, 17.2, .5), (10, 17.4, .55)]
    for i, (b, r, s) in enumerate(spots):
        c = blob('rub%d' % i, s, 2, .34, 1.7 / s, 60 + i, scale=(R.uniform(.9, 1.5), R.uniform(.7, 1.1), R.uniform(.45, .8))); c.data.materials.append(mg if s > .38 and i % 2 == 0 else mb)
        xf(c, loc=at(b, r, Z + s * (.28 if r < 16 else .05) - (.0 if r < 16 else .2)), rot=(R.uniform(-.4, .4), R.uniform(-.4, .4), R.uniform(0, 6))); out.append(c)
    for k in range(46):                                                                       # grit and small sherds
        b = R.uniform(-GAP - 9, GAP + 9); r = R.uniform(11.8, 16.6); s = R.uniform(.035, .11)
        c = blob('grit', s, 1, .4, 2. / s, 200 + k, scale=(R.uniform(1., 1.8), 1, R.uniform(.3, .6))); c.data.materials.append(mb); xf(c, loc=at(b, r, Z + s * .2), rot=(0, 0, R.uniform(0, 6))); out.append(c)
    o = join(out, 'rubble'); S.add(o, .8); return o


# ------------------------------------------------------------------ piers
def piers(S):
    """Square piers along the wall, each with a cobalt finial; the two at the gap are taller and carry bowls of fire."""
    R = random.Random(31); mw = ware(S, 'pier', None, sc=2.6, gold_attr='gold'); mbl = mats.ceramic('pier_blue', S.U, body=CLAY, glaze_attr=None, glazed=1., craze=0., craze_stain=0., rings=0., gloss=.05, hot_attr=None, scale=2.6, **BLUE)
    mb = broken(S, 'pier_break', 2.6); mc = mats.lava('bowl_coal', S.U, crust=.72, scale=.5); mi = mats.simple('bowl_iron', S.U, base=(.06, .05, .045), rough=.55, metal=0., grime=.6, wear=.5, scale=2.)
    out = []; q = math.sqrt(2)
    for i, b in enumerate(PIERS):
        gate = abs(b) == 38; h = 1.55 if gate else 1.02; w = .50 if gate else .43
        sh = lathe('pier%d' % i, [(w * q * 1.16, Z - .1), (w * q * 1.16, Z + .16), (w * q, Z + .22), (w * q, h - .20), (w * q * 1.14, h - .14), (w * q * 1.18, h - .04), (w * q * 1.06, h), (.02, h + .03)], 4)
        xf(sh, rot=(0, 0, math.radians(45))); smooth(sh, math.radians(30)); sh.data.materials.append(mw); parts = [sh]
        if gate:
            bowl = lathe('bowl', [(.16, h), (.22, h + .10), (.20, h + .16), (.46, h + .34), (.66, h + .46), (.70, h + .56), (.64, h + .57), (.58, h + .50), (.3, h + .44), (.02, h + .43)], 28); bowl.data.materials.append(mi)
            coal = lathe('coal', [(.60, h + .50), (.45, h + .58), (.24, h + .63), (.02, h + .65)], 20); displace_noise(coal, .035, 6., i); coal.data.materials.append(mc); parts += [bowl, coal]
        elif i == 3:                                                                          # one finial has gone, its stump is left
            st = lathe('fin', [(.17, h), (.20, h + .07), (.13, h + .16), (.02, h + .17)], 14); st.data.materials.append(mb); parts.append(st)
        else:
            fn = lathe('fin', [(.17, h), (.21, h + .06), (.12, h + .15), (.14, h + .20), (.30, h + .33), (.365, h + .50), (.30, h + .68), (.15, h + .82), (.07, h + .92), (.085, h + .98), (.02, h + 1.02)], 20, smooth_n=30)
            fn.data.materials.append(mbl); parts.append(fn)
        o = join(parts, 'pier%d' % i); xf(o, loc=at(b, 16.42), rot=(R.uniform(-.012, .012), R.uniform(-.012, .012), -math.radians(b) + R.uniform(-.03, .03))); out.append(o)
    o = join(out, 'piers')
    from kit import paint as vpaint
    vpaint(o, 'gold', lambda p, n: 1. if abs(bearing(p.x, p.y)) < 40 else 0.); S.add(o, 1.5); return o


# ------------------------------------------------------------------ bottle kilns
BOTTLE = [(.02, -6.), (3.30, -6.), (3.42, -2.), (3.50, .6), (3.42, 2.4), (3.05, 4.3), (2.35, 6.1), (1.62, 7.6), (1.20, 8.9), (1.08, 10.4), (1.10, 11.2), (1.30, 11.7), (1.34, 11.95), (1.22, 12.1), (.98, 12.0), (.94, 11.6), (.02, 11.5)]


def kiln(S, i, b, r, s, seed, px=4096):
    """A bottle oven standing on the tower's shoulder behind the wall: white ware, cobalt poured from its neck in long runs, a fire mouth
    facing the plate with soot above it, fire in its throat."""
    pc = catmull(BOTTLE, 70); al = near.arclen(pc); L = float(al[-1]); C = TAU * 3.5; zv = lambda z: float(al[2:][np.argmin(np.abs(pc[2:, 1] - z) + (pc[2:, 0] < .5) * 9)])
    bands = [(zv(-.4), .02, 'rule', 0, {}), (zv(-.3), zv(.5) - zv(-.3), 'lappets', 30, dict(lw=.022)), (zv(.6), .02, 'rule', 0, {}),
             (zv(1.3), zv(8.2) - zv(1.3), 'drips', 46, dict(seed=seed, cap=.26)), (zv(8.1), zv(11.55) - zv(8.1), 'solid', 0, dict(a=.92))]
    st = paint.strip(px, C, bands, L, seed=seed)
    m = ware(S, 'kiln%d' % i, paint.to_image('kiln%d_paint' % i, st.density()), sc=5.5, soot_attr='soot', gold_attr='gold', craze=34., craze_cover=.22)
    mb = broken(S, 'kiln%d_break' % i, 5.5); mf = mats.lava('kiln%d_fire' % i, S.U, crust=.50, scale=1.6); md = broken(S, 'kiln%d_dark' % i, 5.5, body=(.05, .04, .035))
    o = lathe('kiln%d' % i, BOTTLE, 44, smooth_n=46, uv_scale=1 / L, wob=lambda a, z, t: 1 + .010 * math.sin(a * 2 + seed) + .006 * math.sin(a * 5 + z * .8)); o.data.materials.append(m); o.data.materials.append(mb)
    cleanup(o, 1e-3)
    # the fire mouth: an arched niche toward the plate, its back wall burning
    bm = bmesh.new(); pts = [(-.78, 0), (-.78, 1.25)] + [(math.cos(t) * .78, 1.25 + math.sin(t) * .62) for t in np.linspace(math.pi, 0, 12)[1:-1]] + [(.78, 1.25), (.78, 0)]
    vs = [bm.verts.new((x, y, z)) for y in (-.9, 1.1) for x, z in pts]; n = len(pts); bm.faces.new(vs[:n][::-1]); bm.faces.new(vs[n:])
    for k in range(n): k2 = (k + 1) % n; bm.faces.new((vs[k], vs[k2], vs[n + k2], vs[n + k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); c = new_obj('mouth', bm); c.data.materials.append(md); c.data.materials.append(mf)
    for p in c.data.polygons: p.material_index = 1 if p.normal.y > .9 else 0                                                        # the far end of the niche is the fire
    xf(c, loc=(0, -3.5 + .1, .75)); boolean(o, c)
    # fire in the throat: a disc of melt just under the lip
    th = lathe('throat%d' % i, [(.93, 11.62), (.5, 11.66), (.02, 11.68)], 20); th.data.materials.append(mf)
    for k in range(2):                                                                         # knocks
        R = random.Random(seed * 5 + k); a = R.uniform(.8, 5.4); zc = R.choice((3.4, 6.6, 11.9)); rad = float(np.interp(zc, pc[2:, 1], pc[2:, 0])); rr = R.uniform(.25, .5)
        cc = blob('c', rr, 3, .35, 2.2 / rr, seed + k, loc=(math.sin(a) * rad, -math.cos(a) * rad, zc)); cc.data.materials.append(mb); boolean(o, cc)
    from kit import paint as vpaint
    vpaint(o, 'soot', lambda p, n: max(0., 1 - math.hypot(p.x, (p.z - 2.2) * .55) / 1.5) * (1. if p.y < -1.5 else 0.) * .9 + max(0., (p.z - 11.2) / .9) * .8)
    vpaint(o, 'gold', lambda p, n: 1. if 10.3 < p.z < 11.3 else 0.)
    o = join([o, th], 'kiln%d' % i); x, y, _ = at(b, r)
    xf(o, scale=(s, s, s)); xf(o, loc=(x, y, 0), rot=(0, 0, -math.radians(b))); S.add(o, 1.4 if i == 0 else 1.2); return o     # the mouth, modelled toward -y, turned to face the plate


def build(final=False):
    """Sets: top (the paving, its own sheet) and wall5 (parapet, piers, rubble, kilns). rim5 is the plate's lip, floor5 the plate itself for its lightmap."""
    T = Set('top', 4096 if final else 2048, scale=3.); W = Set('wall5', 4096 if final else 2048, scale=3.); Rm = Set('rim5', 2048 if final else 1024, scale=2.5); F = Set('floor5', 256)
    paving(T, 4096 if final else 2048); parapet(W, 8192 if final else 4096); piers(W); rubble(W)
    for i, (b, r, s, sd) in enumerate(KILNS): kiln(W, i, b, r, s, sd, 4096 if final else 2048)
    lip = near.rim(Rm, 4096 if final else 2048)
    bm = bmesh.new(); bm.from_mesh(lip.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v.co.z < Z - .08 for v in f.verts)], context='FACES'); bm.to_mesh(lip.data); bm.free()     # under the paving nobody looks
    fl = lathe('floor', [(near.R_FLOOR, 0), (7.2, 0), (6.4, 0), (5.2, 0), (3.8, 0), (2.4, 0), (1.2, 0), (.4, 0), (.02, 0)], 128); near.planar(fl, 'atlas', near.R_FLOOR / .495)
    mf = bpy.data.materials.new('floor5'); mf.use_nodes = True; fl.data.materials.append(mf); F.add(fl, own_uv=True)                # only its lightmap is made here: the plate itself is the harbour's
    return T, W, Rm, F
