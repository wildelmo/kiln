"""The far shore: an island of colossal crockery with a town on its terraces and the great kiln on top. It is too far away to
need geometry in the game, so it is built here in full and photographed once from where the player stands."""
import sys, math, random; import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
from kit import *
from nodes import G, V
import kit, mats, paint
from world import *
vp = kit.paint          # vertex attribute painter (the paint module is the brushwork)

HAZE = (.50, .62, .76); BETA = .00055


def haze(m):
    """Air between the eye and the far shore: every far material fades toward the colour of the horizon with distance."""
    nt = m.node_tree; g = G(nt); out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); src = out.inputs[0].links[0].from_socket
    d = V(g, g.n('ShaderNodeCameraData').outputs['View Distance']); f = 1 - g.m('POWER', math.exp(-BETA), d)
    em = g.n('ShaderNodeEmission'); em.inputs[0].default_value = (*HAZE, 1); mx = g.n('ShaderNodeMixShader'); g.set(mx.inputs[0], f)
    nt.links.new(src, mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0]); return m


def porcelain(name, img=None, tint=(.80, .80, .76), s=20., gold=False):
    """White ware at the scale of cliffs: cobalt brushwork under the glaze, rain streaks under every rim, weed at the tide line, lichen on top."""
    m, g = mats.new_mat(name); P = g.coord('Object'); Ps = g.vm('SCALE', P, scale=1. / s)
    nb = g.noise(Ps, 1.6, 4, .6); nm = g.noise(Ps, 9., 4, .6); nf = g.noise(Ps, 60., 3, .6)
    base = g.mix(nb, [c * .86 for c in tint], [min(1, c * 1.06) for c in tint]); base = g.mix(g.ss(nm, .55, .8) * .25, base, (.70, .66, .56))
    if img is not None:
        pk = (g.image(img, g.uv('paint')) * (.85 + .3 * nm)).sat()
        tr = g.vec(g.m('POWER', math.exp(-5.2), pk), g.m('POWER', math.exp(-3.8), pk), g.m('POWER', math.exp(-1.5), pk)); base = g.vm('MULTIPLY', base, tr)
    x, y, z = g.xyz(P)
    st = g.noise(g.vec(x * .9, y * .9, z * .035), 1., 4, .7) * g.ss(g.attr('streak'), .0, 1.)            # long vertical runs of dirt below a rim
    base = g.mix(g.ss(st, .42, .75) * .62, base, (.20, .17, .12))
    cz = g.voronoi(g.vm('ADD', Ps, g.vm('SCALE', g.noise(Ps, 3., 2, .5, out='Color'), scale=.12)), 3.2, 'DISTANCE_TO_EDGE'); keep = g.ss(g.noise(g.vm('ADD', Ps, (7., 3., 1.)), .8, 2, .5), .48, .6)
    line = (1 - g.ss(cz + (1 - keep) * .5, .004, .016))
    if gold: base = g.mix(line, base, mats.GOLD)
    else: base = g.mix(line * .7, base, (.07, .06, .05))
    pour = g.ss(g.attr('pour') + (g.noise(g.vec(x * 2.2 / s * 9, y * 2.2 / s * 9, z * .02), 1., 3, .6) - .5) * .9, .45, .52)       # a second glaze tipped over the top, running down in tongues
    base = g.mix(pour, base, g.mix(nb, (.008, .020, .16), (.02, .05, .30)))
    ms = g.ss(g.attr('moss') + (nm - .5) * .9 + (nf - .5) * .3, .35, .75); base = g.mix(ms * .9, base, g.mix(nb, (.03, .055, .02), (.10, .12, .04)))
    rough = g.lerp(ms, g.lerp(pour, .16 + g.ss(nm, .4, .8) * .25 + g.ss(st, .42, .75) * .4, .08), .8)
    ch = dict(base=base, rough=rough, metal=line if gold else 0., normal=g.bump((nm - .5) * .05 * s / 20 - line * .08, 1., 1.))
    return haze(mats.finish(m, g, ch))


def plain(name, col, rough=.8, var=.2, scale=1., emit=None):
    m, g = mats.new_mat(name); n = g.noise(g.coord('Object'), scale, 4, .6); ch = dict(base=g.mix(n, [c * (1 - var) for c in col], [min(1, c * (1 + var)) for c in col]), rough=rough, metal=0.)
    if emit: ch['emit'] = g.m('ADD', emit, 0.); ch['emit_gain'] = 1.; ch['emit_col'] = col
    return haze(mats.finish(m, g, ch))


def foliage(name, col, scale=.6):
    m, g = mats.new_mat(name); P = g.coord('Object'); n = g.noise(P, scale, 5, .7); n2 = g.noise(P, scale * 6, 3, .7)
    base = g.mix(n, [c * .55 for c in col], [min(1, c * 1.5) for c in col]); base = g.mix(g.ss(n2, .6, .8) * .5, base, [min(1, c * 2.2 + .02) for c in col])
    return haze(mats.finish(m, g, dict(base=base, rough=.75, metal=0., normal=g.bump((n2 - .5) * .25, 1., 1.))))


def lava_mat(name, gain=4.):
    """Molten glaze seen from far off. The colours are picked through the game's tone curve: a body of pure orange, yellow only in the
    hottest runs, red where it cools, rafts of dark crust. Anything brighter comes out as a white glare, not as fire."""
    m, g = mats.new_mat(name); P = g.coord('Object'); x, y, z = g.xyz(P)
    w = g.vm('ADD', g.vec(x * .5, y * .5, z * .12), g.vm('SCALE', g.noise(P, .4, 3, .6, out='Color'), scale=.6)); n = g.noise(w, 1.2, 5, .65); crust = g.ss(n, .53, .63)
    run = g.ss(g.noise(g.vm('ADD', w, g.vec(7.3, 1.9, 4.1)), .75, 3, .55), .30, .70)                   # hot runs and cooler ones, drawn out down the fall
    f = (1 - crust) * (.20 + .80 * run)
    heat = g.ramp(f, [(0., (.010, .0004, 0.)), (.22, (.10, .006, .0003)), (.50, (.62, .028, .001)), (.80, (.85, .060, .003)), (1., (1., .16, .025))])
    cast = g.ramp(f, [(0., (0., 0., 0.)), (.5, (.34, .11, .025)), (1., (.48, .19, .05))])                  # what it throws on the walls round it: orange and weaker (the pure colour it shows the eye lit the town pink)
    cam = g.n('ShaderNodeLightPath').outputs['Is Camera Ray']; col = g.n('ShaderNodeMix', data_type='RGBA'); g.t.links.new(cam, col.inputs[0]); g.set(col.inputs[6], cast); g.set(col.inputs[7], heat)
    ch = dict(base=(.03, .025, .02), rough=.7, metal=0., emit=g.m('ADD', gain, 0.), emit_gain=1., emit_col=type(heat)(g, col.outputs[2]))
    return mats.finish(m, g, ch)


def vol(name, col, density, scale):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); g = G(nt); out = nt.nodes.new('ShaderNodeOutputMaterial'); v = nt.nodes.new('ShaderNodeVolumePrincipled')
    n = g.noise(g.coord('Object'), scale, 4, .65); d = g.ss(n, .38, .62) * density; v.inputs['Color'].default_value = (*col, 1); v.inputs['Anisotropy'].default_value = .3
    nt.links.new(d.s, v.inputs['Density']); nt.links.new(v.outputs[0], out.inputs['Volume']); return m


# ------------------------------------------------------------------ the big ware
def vessel(name, x, y, z0, r, h, seed=0, kind='cup', flare=.14, seg=96, scroll=True, gold=False):
    """A cup, bowl or jar the size of a hill, its wall painted and its rim dripping glaze. Returns (object, top z, top radius)."""
    R = random.Random(seed); t = r * .035 + .4
    if kind == 'cup': prof = [(r * (1 - flare) * .96, -6), (r * (1 - flare), 0), (r * (1 - flare * .55), h * .35), (r * (1 - flare * .2), h * .7), (r * .995, h * .93), (r * 1.012, h * .985), (r * .995, h), (r * .965, h - .02 * h), (r * .93, h - .6 - .03 * h), (r * .5, h - .7 - .03 * h), (.05, h - .7 - .03 * h)]
    elif kind == 'bowl': prof = [(r * .45, -6), (r * .5, 0), (r * .74, h * .22), (r * .9, h * .5), (r * .985, h * .82), (r * 1.01, h * .98), (r * .99, h), (r * .96, h - .02 * h), (r * .92, h - .6 - .03 * h), (r * .5, h - .7 - .03 * h), (.05, h - .7 - .03 * h)]
    else: prof = [(r * .62, -6), (r * .66, 0), (r * .9, h * .25), (r, h * .5), (r * .92, h * .78), (r * .7, h * .93), (r * .66, h * .985), (r * .64, h), (r * .60, h - .02 * h), (r * .57, h - .5), (r * .3, h - .6), (.05, h - .6)]
    pc = catmull(prof, 44); al = np.concatenate([[0], np.cumsum(np.hypot(*(pc[1:] - pc[:-1]).T))]); L = float(al[-1]); at = lambda z: float(al[np.argmin(np.abs(pc[:30, 1] - z))]); C = TAU * r
    px = int(min(8192, max(1024, C / .085))); nb = max(6, int(round(C / (h * .62 * 1.9) / 2)) * 2)
    bands = [(at(h * .02), at(h * .14) - at(h * .02), 'lappets', max(12, int(C / (h * .1))), dict(lw=h * .004)), (at(h * .16), h * .008, 'rule', 0, {})]
    if scroll: bands += [(at(h * .20), at(h * .62) - at(h * .20), 'scroll', nb, dict(lw=h * .005, seed=seed))]
    bands += [(at(h * .64), h * .008, 'rule', 0, {}), (at(h * .52 if not scroll else h * .66), at(h * .995) - at(h * .52 if not scroll else h * .66), 'drips', int(C / (h * .11)), dict(seed=seed, cap=.2 if scroll else .12))]
    img = paint.to_image(name + '_p', paint.strip(px, C, bands, L, seed).density(seed))
    wob = lambda a, z, tt: 1 + .012 * math.sin(a * 2 + seed) + .006 * math.sin(a * 5 + seed * 2.) + .003 * math.sin(a * 11 + z * .2)
    o = lathe(name, prof, seg, smooth_n=44, uv_scale=1 / L, wob=wob); o.data.materials.append(porcelain(name, img, s=r * .45, gold=gold))
    vp(o, 'streak', lambda p, n: max(0., 1 - (h - p.z) / (h * .8)) * (1. if math.hypot(p.x, p.y) > r * .5 else 0.)); vp(o, 'moss', lambda p, n: max((1.6 - p.z) / 2.2 + .2, (p.z - h + .2) * 2.5 if math.hypot(p.x, p.y) < r * .97 else 0.))
    o['rsea'] = float(np.interp(SEA - z0, pc[:14, 1], pc[:14, 0])) if z0 < SEA else 0.
    o.location = (x, y, z0); return (o, z0 + h - .6, r * .56) if kind == 'jar' else (o, z0 + h - .7 - .03 * h, r * .93)       # a jar's deck is the floor of its narrow mouth


PROTO = {}
def proto(kind, i):
    """One of a few models of each kind of thing that stands on the terraces; the town is these, copied."""
    key = (kind, i)
    if key in PROTO: return PROTO[key]
    R = random.Random(hash(key) & 0xffff)
    if kind == 'house':
        bm = bmesh.new(); w, d, hh = R.uniform(4.5, 7.5), R.uniform(4.5, 6.5), R.uniform(3.4, 6.8)
        def box(cx, cy, cz, sx, sy, sz, mi):
            r = bmesh.ops.create_cube(bm, size=1., matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1)))
            for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = mi
        def ball(cx, cy, cz, rad, mi, sz=1.):
            r = bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=rad, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((1, 1, sz, 1)))
            for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = mi; f.smooth = True
        def arch(cx, cy, wd, ht, mi, side=False):                                                     # an arched opening on the front (or the right side)
            if side: box(cx + .02, cy, ht / 2, .12, wd, ht, mi); r = bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=wd / 2, radius2=wd / 2, depth=.12, matrix=Matrix.Translation((cx + .02, cy, ht)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
            else: box(cx, cy - .02, ht / 2, wd, .12, ht, mi); r = bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=wd / 2, radius2=wd / 2, depth=.12, matrix=Matrix.Translation((cx, cy - .02, ht)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
            for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = mi
        def window(wx, fy, wz, s=1.):
            box(wx, fy - .04, wz, .62 * s, .1, 1.05 * s, 3); box(wx - .47 * s, fy - .07, wz, .30 * s, .08, 1.05 * s, 2); box(wx + .47 * s, fy - .07, wz, .30 * s, .08, 1.05 * s, 2); box(wx, fy - .12, wz - .58 * s, .9 * s, .22, .08, 0)
        box(0, 0, hh / 2, w, d, hh, 0); box(0, 0, hh + .22, w + .3, d + .3, .44, 0)                    # walls and parapet
        top = hh
        if i % 4 in (1, 2):                                                                              # a second storey, set back, with its own terrace
            w2, d2, h2 = w * R.uniform(.5, .7), d * R.uniform(.55, .8), R.uniform(2.6, 3.6); ox = (w - w2) / 2 * (1 if i % 2 else -1); oy = (d - d2) / 2
            box(ox, oy, hh + h2 / 2, w2, d2, h2, 0); box(ox, oy, hh + h2 + .18, w2 + .26, d2 + .26, .36, 0); window(ox, oy - d2 / 2, hh + h2 * .55, .9); top = hh + h2; tw, td, tox, toy = w2, d2, ox, oy
        else: tw, td, tox, toy = w, d, 0., 0.
        if i % 3 == 0: box(w * .5 + 1.5, .5, hh * .30, 3.0, d * .8, hh * .60, 0); box(w * .5 + 1.5, .5, hh * .60 + .15, 3.2, d * .8 + .2, .3, 0); arch(w * .5 + 1.5, .5 - d * .4, 1.3, hh * .34, 3)   # a lower wing with its own door
        if i % 5 == 3: box(-w * .3, d * .2, top + 1.6, w * .36, d * .4, 3.2, 0); ball(-w * .3, d * .2, top + 3.2, w * .15, 1)                        # a turret with a cap
        if i % 2 == 0: box(tox, toy, top + .6, min(tw, td) * .62, min(tw, td) * .62, .5, 0); ball(tox, toy, top + .85, min(tw, td) * .34, 1, 1.05)      # dome on a drum
        elif i % 4 == 3:                                                                                # a barrel vault
            r = bmesh.ops.create_cone(bm, segments=14, radius1=d * .42, radius2=d * .42, depth=w * .96, matrix=Matrix.Translation((0, 0, hh + .3)) @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Diagonal((.55, 1, 1, 1)))
        if i % 4 == 0:                                                                                  # a loggia: three dark arches along the ground floor
            for k in (-1, 0, 1): arch(k * w * .27, -d / 2, w * .19, hh * .36, 3)
        else: dx = R.uniform(-w * .25, w * .25); arch(dx, -d / 2, 1.2, 1.9, 2)                           # arched door
        for k in range(3): window(R.uniform(-w * .4, w * .4), -d / 2, hh * R.uniform(.62, .8))
        for k in range(2): wy = R.uniform(-d * .3, d * .3); wz = hh * R.uniform(.5, .8); box(w / 2 + .04, wy, wz, .1, .62, 1.05, 3); box(w / 2 + .07, wy - .47, wz, .08, .30, 1.05, 2)
        for k in range(5): box(-w / 2 - .55, -d * .5 + .5 + k * .62, .3 + k * .3, 1.1, .62, .6 + k * .6, 0)                                          # outside stair
        cx, cy = R.uniform(-tw * .3, tw * .3) + tox, toy + td * .3                                       # the chimney is a little bottle kiln, as every chimney here is
        r = bmesh.ops.create_cone(bm, segments=10, radius1=.42, radius2=.2, depth=1.7, matrix=Matrix.Translation((cx, cy, top + 1.0)))
        for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = 1 if i % 3 == 1 else 0
        box(tox - tw * .3, toy - td * .2, top + .75, .7, .7, .7, 4); box(tox + tw * .25, toy - td * .3, top + .65, .5, .5, .5, 4)   # jars drying on the roof
        o = new_obj('house%d' % i, bm)
        for nm, col, ro in (('plaster', (.84, .82, .76), .85), ('dome', (.02, .05, .30), .12), ('door', (.03, .09, .26), .45), ('window', (.03, .04, .055), .2), ('pot', (.50, .22, .10), .8)):
            o.data.materials.append(bpy.data.materials.get(nm) or plain(nm, col, ro, .08 if nm == 'plaster' else .15, .4))
    elif kind == 'cypress':
        hh = R.uniform(7, 12); o = lathe('cyp%d' % i, [(.02, 0), (.25, .3), (hh * .09, hh * .12), (hh * .10, hh * .35), (hh * .075, hh * .65), (hh * .035, hh * .88), (.02, hh)], 12, smooth_n=20)
        displace_noise(o, .35, .8, i, 3); o.data.materials.append(foliage('cypress', (.022, .055, .022), .5))
    elif kind == 'pine':
        bm = bmesh.new(); hh = R.uniform(5, 8); bmesh.ops.create_cone(bm, segments=7, radius1=.26, radius2=.16, depth=hh, matrix=Matrix.Translation((0, 0, hh / 2)) @ Matrix.Rotation(R.uniform(-.12, .12), 4, 'X'))
        for f in bm.faces: f.material_index = 1
        for k in range(11):                                                                              # an umbrella of small clumps, not one green ball
            a = R.uniform(0, TAU); q = math.sqrt(R.random()) * 2.6
            r = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=R.uniform(.8, 1.5), matrix=Matrix.Translation((math.cos(a) * q, math.sin(a) * q, hh + .5 - q * q * .09 + R.uniform(-.25, .3))) @ Matrix.Diagonal((1.25, 1.25, .5, 1)))
        for k in range(3):                                                                               # boughs
            a = k * 2.1 + R.uniform(-.4, .4); r = bmesh.ops.create_cone(bm, segments=5, radius1=.12, radius2=.07, depth=2.4, matrix=Matrix.Translation((math.cos(a) * .9, math.sin(a) * .9, hh - .5)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(.95, 4, 'Y'))
            for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = 1
        o = new_obj('pine%d' % i, bm); displace_noise(o, .28, 1.1, i + 5, 3); smooth(o, math.radians(50)); o.data.materials.append(foliage('pine', (.035, .085, .03), .4)); o.data.materials.append(plain('trunk', (.16, .10, .06), .9, .2))
    else:
        o = blob('bush%d' % i, R.uniform(1.2, 2.4), 2, .3, .8, i, scale=(1.2, 1.2, .7)); smooth(o); o.data.materials.append(foliage('bush', (.08, .13, .04) if i % 2 else (.11, .13, .08), .7))
    o.location = (0, 0, -500); PROTO[key] = o; return o


def put(kind, i, x, y, z, rot, s=1.):
    p = proto(kind, i); o = bpy.data.objects.new(p.name + '_i', p.data); bpy.context.scene.collection.objects.link(o); o.location = (x, y, z); o.rotation_euler = (0, 0, rot); o.scale = (s, s, s); return o


def town(R, tops):
    """Houses, cypresses, pines and scrub on every terrace, thickest on the side that faces the harbour."""
    grass = plain('grass', (.16, .17, .07), .9, .35, .12); n = 0
    for (x, y, z, r, hole) in tops:
        bpy.ops.mesh.primitive_circle_add(vertices=64, radius=r, fill_type='NGON', location=(x, y, z + .05)); bpy.context.object.data.materials.append(grass)
        cnt = int(r * r * .05) + 6
        for k in range(cnt):
            a = R.uniform(0, TAU); q = math.sqrt(R.uniform(.12, 1.)) * r * .97; px, py = x + math.sin(a) * q, y + math.cos(a) * q
            if any(math.hypot(px - hx, py - hy) < hr * 1.03 for hx, hy, hr in hole): continue
            edge = q > r * .72; kd = R.random(); face = math.atan2(-px, py + 3.4)
            if kd < (.42 if edge else .2): put('house', R.randrange(10), px, py, z, face + math.pi + R.uniform(-.5, .5) if False else math.atan2(px - 0, -(py + 3.4)) + math.pi + R.uniform(-.4, .4), R.uniform(.85, 1.25))
            elif kd < .68: put('cypress', R.randrange(4), px, py, z, R.uniform(0, 6), R.uniform(.8, 1.3))
            elif kd < .82: put('pine', R.randrange(3), px, py, z, R.uniform(0, 6), R.uniform(.8, 1.3))
            else: put('bush', R.randrange(4), px, py, z, R.uniform(0, 6), R.uniform(.8, 1.6))
            n += 1
    return n


def shard(name, r, seed, thick=None):
    """A broken piece of some great pot: a patch of a sphere's wall with a ragged outline."""
    R = random.Random(seed); bm = bmesh.new(); n = 14; th = R.uniform(.5, 1.0); ph = R.uniform(.45, .9); grid = {}
    for i in range(n + 1):
        for j in range(n + 1):
            a = (i / n - .5) * th; b = (j / n - .5) * ph + .5; grid[i, j] = bm.verts.new((math.sin(a) * math.cos(b) * r, -math.cos(a) * math.cos(b) * r + r * .8, math.sin(b) * r - r * .35))
    for i in range(n):
        for j in range(n):
            u, v = (i + .5) / n - .5, (j + .5) / n - .5
            if math.hypot(u, v) * 2 < .78 + .3 * noise.noise(Vector((u * 3 + seed, v * 3, seed * .7))): bm.faces.new((grid[i, j], grid[i + 1, j], grid[i + 1, j + 1], grid[i, j + 1]))
    for v in [v for v in bm.verts if not v.link_faces]: bm.verts.remove(v)
    bm.normal_update(); o = new_obj(name, bm); mod(o, 'SOLIDIFY', thickness=thick or r * .09, offset=0); smooth(o, math.radians(50)); return o


def giant(x, y, z, face):
    """The maker asleep on his hill: kneeling, head bowed, one arm long lost, blue glaze poured over his shoulders."""
    mb = bpy.data.metaballs.new('maker'); mb.resolution = .7; mb.threshold = .6; o = bpy.data.objects.new('maker', mb); bpy.context.scene.collection.objects.link(o)
    def b(px, py, pz, r, sx=1., sy=1., sz=1.):
        e = mb.elements.new(); e.type = 'ELLIPSOID'; e.co = (px, py, pz); e.radius = r * 1.55; e.size_x, e.size_y, e.size_z = sx, sy, sz
    b(0, 0, 9, 6.2, 1.15, 1, 1); b(0, -.6, 14, 5.6, 1.1, .9, 1); b(0, -1.6, 19.5, 6.6, 1.25, .85, 1); b(0, -2.4, 22.5, 6.0, 1.45, .8, .8)                 # hips, belly, chest, yoke
    b(-8.8, -1.6, 23.2, 3.9); b(8.6, -1.4, 23.0, 3.6); b(0, -3.2, 26.2, 2.9); b(0, -6.4, 29.0, 4.1, .9, 1.05, 1.15)                                      # shoulders, neck, bowed head
    b(-10.4, -3.0, 18.4, 3.1, 1, 1, 1.5); b(-10.6, -6.4, 13.6, 2.8); b(-8.8, -10.4, 11.6, 2.6, 1, 1.6, 1); b(-6.6, -14.0, 11.4, 2.5, 1.2, 1.1, .8)       # the arm that is left, hand on the knee
    for sx in (-1, 1):
        b(sx * 4.8, -5.5, 8.4, 4.6, 1, 1.5, 1); b(sx * 5.2, -11.5, 8.8, 4.1, 1, 1.5, 1); b(sx * 5.2, -15.6, 8.6, 3.8)                                    # thigh, knee
        b(sx * 5.4, -11.5, 3.0, 3.2, 1, 1.7, 1); b(sx * 5.4, -4.5, 2.6, 3.0, 1, 1.7, 1); b(sx * 5.2, 2.5, 2.4, 2.7, 1, 1.4, .9)                           # shin folded under, foot
    active(o); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; smooth(o)
    cut = blob('c', 4.2, 3, .4, .35, 77, loc=(12.2, -1.2, 21.5)); boolean(o, cut)                                                                       # where the other arm broke away
    mod(o, 'DISPLACE', texture=bpy.data.textures.new('mk', 'CLOUDS'), strength=.5, mid_level=.5); smooth(o)
    o.data.materials.clear(); o.data.materials.append(porcelain('maker', None, s=9.)); vp(o, 'streak', lambda p, n: .7 if n.z < .3 else .2); vp(o, 'moss', lambda p, n: (1.5 - p.z) / 3)
    vp(o, 'pour', lambda p, n: (p.z - 19.5) / 6 + .35 * n.z)
    o.location = (x, y, z); o.rotation_euler = (0, 0, face); return o


def build(seed=11):
    """Lay out the island. Coordinates are the game's: x right, y away from the player, z up; the sea is at SEA."""
    R = random.Random(seed); objs = []; tops = []
    def V(x, y, z0, r, h, kind='cup', **kw):
        o, tz, tr = vessel('v%d' % len(objs), x, y, z0, r, h, seed=len(objs) + 3, kind=kind, **kw); objs.append(o); return (x, y, tz, tr)
    # the kiln mountain: four great cups stacked off-centre, the bottle kiln on the last
    m0 = V(34, 128, -4, 58, 22); m1 = V(40, 134, 15, 44, 18); m2 = V(44, 138, 30, 31, 15); m3 = V(42, 140, 42, 19, 9, scroll=False)
    tops += [(*m0, [(40, 134, 44)]), (*m1, [(44, 138, 31)]), (*m2, [(42, 140, 19)]), (*m3, [(42, 140, 11)])]
    # its shoulders and outliers
    for a in ((-14, 104, -4, 21, 17, 'bowl'), (2, 88, -4, 13, 10, 'jar'), (74, 98, -4, 24, 23, 'cup'), (96, 120, -4, 26, 33, 'jar'), (58, 80, -4, 13, 11, 'bowl'), (27, 78, -4, 10, 6.5, 'cup')):
        t = V(*a[:5], kind=a[5]); tops.append((*t, []))
    # the walls of the harbour mouth, left and right, and the far side of the bay behind the player
    for a in ((-60, 70, -5, 23, 36, 'cup'), (-52, 40, -5, 12, 22, 'jar'), (-80, 34, -5, 27, 46, 'cup'), (-42, 94, -5, 12, 16, 'bowl'), (76, 34, -5, 18, 19, 'bowl'), (100, 60, -5, 27, 28, 'cup'),
              (-70, -30, -5, 23, 21, 'cup'), (66, -44, -5, 23, 25, 'jar'), (0, -96, -5, 42, 19, 'cup'), (-50, -82, -5, 21, 31, 'cup')):
        t = V(*a[:5], kind=a[5], gold=a[0] == -80); tops.append((*t, []))
    # other islands of the archipelago, far out
    for a in ((-420, 900, -8, 150, 120, 'jar'), (-250, 1500, -8, 220, 90, 'bowl'), (520, 1300, -8, 200, 160, 'cup'), (900, 700, -8, 130, 100, 'jar'), (-1400, 500, -8, 260, 180, 'cup'), (300, 2600, -8, 380, 260, 'jar'), (-900, -1200, -8, 260, 150, 'bowl'), (1200, -900, -8, 240, 190, 'cup')):
        V(*a[:5], kind=a[5], seg=64)
    # (a kneeling statue stood on objs[7] here; at this distance it read as a lump, so the jar carries town like the others)
    print('town', town(R, tops))
    # the kiln: a bottle of cobalt glaze, fire at its mouth and breaking from its foot
    bprof = [(8.6, 0), (9.2, 4), (9.0, 12), (7.6, 19), (5.0, 25), (3.5, 29), (3.3, 35), (3.9, 37.5), (3.6, 38.2), (2.9, 37.6), (2.8, 30)]
    pc = catmull(bprof, 40); Lb = float(np.cumsum(np.hypot(*(pc[1:] - pc[:-1]).T))[-1]); C = TAU * 9.2
    img = paint.to_image('bottle_p', paint.strip(2048, C, [(0., Lb * .50, 'solid', 0, dict(a=.95)), (Lb * .13, Lb * .17, 'scroll', 6, dict(lw=.12, seed=5, inv=True)), (Lb * .52, .25, 'rule', 0, {}), (Lb * .56, Lb * .30, 'solid', 0, dict(a=.95)), (Lb * .60, Lb * .10, 'lappets', 16, dict(lw=.09, inv=True))], Lb, 5).density())
    b = lathe('bottle', bprof, 64, smooth_n=40, uv_scale=1 / Lb); b.data.materials.append(porcelain('bottle', img, s=6.)); vp(b, 'streak', lambda p, n: .5); vp(b, 'moss', lambda p, n: 0.); b.location = (42, 140, m3[2]); objs.append(b)
    lv = lava_mat('lava', 4.); bpy.ops.mesh.primitive_circle_add(vertices=24, radius=2.9, fill_type='NGON', location=(42, 140, m3[2] + 36.5)); bpy.context.object.data.materials.append(lava_mat('mouth', 5.))
    # lava: out of the bottle's foot, over each rim in turn, into the sea
    ang = math.atan2(-(42 - 0), 140 + 3.4)                            # the side that faces the player
    tx, ty = math.cos(ang - .25), math.sin(ang - .25)                 # along the rims, across the flow
    def fall(pts, w, off=0., wig=0.):
        P = [(x + tx * (off + wig * math.sin(i * 1.7 + off)), y + ty * (off + wig * math.sin(i * 1.7 + off)), z, w * (1.25 if i % 4 == 1 else .8 if i % 4 == 3 else 1.)) for i, (x, y, z) in enumerate(pts)]
        o = tube('fall', P, seg=8, sub=len(pts) * 6, flat=.25); o.data.materials.append(lv); return o
    def rim(c, k=1.0, dz=0.): x, y, z, r = c; return (x + math.sin(ang - .25) * r * 1.075 * k, y - math.cos(ang - .25) * r * 1.075 * k, z + .7 + dz)
    f = [(42 + math.sin(ang - .25) * 8.8, 140 - math.cos(ang - .25) * 8.8, m3[2] + 1.5), rim(m3, .75), rim(m3, 1.0, .2), rim(m3, 1.02, -5), (rim(m3, 1.04)[0], rim(m3, 1.04)[1], m2[2] + .4),
         rim(m2, .86), rim(m2, 1.0, .2), rim(m2, 1.02, -8), (rim(m2, 1.05)[0], rim(m2, 1.05)[1], m1[2] + .4), rim(m1, .9), rim(m1, 1.0, .2), rim(m1, 1.02, -9), (rim(m1, 1.04)[0], rim(m1, 1.04)[1], m0[2] + .4),
         rim(m0, .93), rim(m0, 1.0, .2), rim(m0, 1.015, -10), (rim(m0, 1.02)[0], rim(m0, 1.02)[1], SEA - .5)]
    # a river of it, braided: the main stream and two that split off lower down and find their own way over the rims
    fall(f, 2.1); fall(f[4:], 1.1, -6.5, 1.2); fall(f[8:], .9, 5.6, 1.0); fall(f[12:], .7, -11., 1.4)
    pool = lava_mat('pool', 3.6)
    for k, c in enumerate((f[4], f[8], f[12])):                         # where it lands on each terrace it spreads before it finds the next lip
        bpy.ops.mesh.primitive_circle_add(vertices=20, radius=1., fill_type='NGON', location=(c[0] + tx * (-1. if k else 0.), c[1] + ty * (-1. if k else 0.), c[2] + .12)); d = bpy.context.object; d.scale = (4.6 + k * 1.4, 2.6 + k * .5, 1); d.rotation_euler = (0, 0, ang - .25); d.data.materials.append(pool)
    # steam where it meets the sea, smoke from the mouth leaning downwind
    sx, sy = f[-1][0], f[-1][1]
    for k in range(5): c = blob('steam', 2.6 + k * 1.2, 3, .35, .12, k, loc=(sx + 2.5 + k * 3. + R.uniform(-1.5, 1.5), sy + R.uniform(-3, 3), SEA + 1.5 + k * 3.6), scale=(1.2, 1.2, 1)); c.data.materials.append(vol('steam%d' % k, (1, 1, 1), .30 / (1 + k * .55), .22))
    for j, c in enumerate((f[4], f[8], f[12])):
        for k in range(3): b2 = blob('steam', 1.5 + k * .8, 3, .35, .12, 30 + j * 3 + k, loc=(c[0] + 3. + k * 2. + R.uniform(-1., 1.), c[1] + R.uniform(-2, 2), c[2] + 1.4 + k * 2.3), scale=(1.2, 1.2, 1)); b2.data.materials.append(vol('steamt%d_%d' % (j, k), (1, 1, 1), .26 / (1 + k * .6), .30))
    for k in range(14):
        c = blob('smoke', 2.6 + k * 2.4, 3, .45, .16, k + 20, loc=(42 + k * k * .75 + R.uniform(-2, 2), 140 + k * 4, m3[2] + 40 + k * 7.5 - k * k * .16), scale=(1.5, 1.3, .9))
        c.data.materials.append(vol('smoke%d' % k, (.50, .46, .43), .034 / (1 + k * .5), .09))
    # an aqueduct from the left shoulder to the harbour wall, another on the right: piers with cup-handle arches
    pm = porcelain('aq', None, s=4.)
    def aqueduct(a, b, n, hgt):
        dx, dy = (b[0] - a[0]) / n, (b[1] - a[1]) / n; L = math.hypot(dx, dy); rot = math.atan2(dy, dx)
        for i in range(n + 1):
            p = lathe('pier', [(1.9, -6), (1.6, hgt * .6), (1.4, hgt * .72), (2.1, hgt * .80), (2.2, hgt)], 12, smooth_n=12); p.location = (a[0] + dx * i, a[1] + dy * i, 0); p.data.materials.append(pm); vp(p, 'streak', lambda q, nn: .7); vp(p, 'moss', lambda q, nn: (1.5 - q.z) / 2)
        for i in range(n):
            arc = tube('arch', [(-L / 2 + 1.5 + (L - 3) * (.5 - .5 * math.cos(t)), 0, hgt * .74 + math.sin(t) * L * .40, 1.25) for t in np.linspace(0, math.pi, 9)], seg=10, sub=24, cap=False); arc.rotation_euler = (0, 0, rot); arc.location = (a[0] + dx * (i + .5), a[1] + dy * (i + .5), 0); arc.data.materials.append(pm); vp(arc, 'streak', lambda q, nn: .5); vp(arc, 'moss', lambda q, nn: 0.)
        bpy.ops.mesh.primitive_cube_add(size=1, location=((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, hgt + L * .40 + 1.6)); d = bpy.context.object; d.scale = (math.hypot(b[0] - a[0], b[1] - a[1]) + 8, 3.6, 2.6); d.rotation_euler = (0, 0, rot); d.data.materials.append(pm); vp(d, 'streak', lambda q, nn: 1.); vp(d, 'moss', lambda q, nn: .0)
    aqueduct((-44, 78), (-18, 106), 5, 12); aqueduct((104, 92), (132, 68), 4, 20)
    # shards the size of houses in the shallows off every shore, each with a collar of foam
    sm = porcelain('shard', None, s=3.); foam = plain('foam', (.9, .93, .93), .9, .05)
    for k in range(46):
        a = R.uniform(-2.3, 2.3); d = R.uniform(52, 105); x, y = math.sin(a) * d, math.cos(a) * d - 3.4
        s = shard('sh%d' % k, R.uniform(3, 9), k + 50); s.location = (x, y, SEA - R.uniform(.5, 2.5)); s.rotation_euler = (R.uniform(-.6, .6), R.uniform(-.6, .6), R.uniform(0, 6)); s.data.materials.append(sm); vp(s, 'streak', lambda q, nn: .6); vp(s, 'moss', lambda q, nn: (.8 - q.z) / 1.5)
    for o in objs:                                             # surf round every foot
        if o.get('rsea') and abs(o.location.x) < 400:
            bpy.ops.mesh.primitive_torus_add(major_radius=o['rsea'] + .5, minor_radius=.7, major_segments=96, minor_segments=6, location=(o.location.x, o.location.y, SEA + .08)); bpy.context.object.scale = (1, 1, .35); bpy.context.object.name = 'surf'; bpy.context.object.data.materials.append(foam)
    return objs


if __name__ == '__main__':
    q = int(sys.argv[sys.argv.index('--q') + 1]) if '--q' in sys.argv else 4
    sc = reset(32); sky_world(); sun_lamp(); build()
    import sky; s = sky.sea_plane(); sc.cycles.max_bounces = 5; sc.cycles.volume_bounces = 3
    sc.render.resolution_x, sc.render.resolution_y = 1920 // (q // 2 or 1), 1080 // (q // 2 or 1); camera(EYE, (10, 60, 14), 17); sc.view_settings.exposure = math.log2(.86)
    print('objects', len(bpy.data.objects), 'tris', sum(tris(o) for o in bpy.data.objects if o.type == 'MESH'))
    render(TMP + '/far_eye.png', 32 if q > 2 else 64)
