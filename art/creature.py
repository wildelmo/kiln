"""Shared scaffolding for creature assets: part pivots come from the game's rig, geometry and textures are made here."""
import json, math, random
import bpy, bmesh
import numpy as np
from kit import *
import mats
from bake import Baker

SPEC = json.load(open(RIG))


class Creature:
    def __init__(self, name, size=2048):
        self.name = name; self.spec = SPEC[name]; self.B = Baker(name, size); self.parts = {}; self.world = {}
        for p in self.spec['parts']:
            w = Vector((0, 0, 0)) if p['parent'] is None else self.world[p['parent']]
            self.world[p['name']] = w + g2b(p['pos'])

    def part(self, name, obj):
        """Register obj (mesh in the part's own frame, origin at its pivot) as part `name`."""
        obj.name = name; obj.data.name = name; obj.location = self.world[name]; self.parts[name] = obj; return obj

    def objs(self): return [self.parts[p['name']] for p in self.spec['parts']]

    def finish(self, outdir, break_mat, angle=66., samples=4, weights=None, preview=None, ktx=True):
        objs = self.objs()
        for o in objs: triangulate(o)
        # a swatch of freshly broken clay: the game points the inside faces of flying shards at it
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=.03); sw = new_obj('_swatch', bm); sw.location = (0, 0, -3); sw.data.materials.append(break_mat); paint(sw, 'hot', lambda p, n: 0.); triangulate(sw)
        objs = objs + [sw]
        print(self.name, 'tris', sum(tris(o) for o in objs), {o.name: tris(o) for o in objs})
        self.B.unwrap(objs, angle=angle, weights=weights); self.B.bake_util(objs); self.B.bake(objs, samples)
        self.B.save(outdir, ktx=ktx)
        uvs = np.array([d.uv[:] for d in sw.data.uv_layers['atlas'].data]).mean(0)
        objs = objs[:-1]; bpy.data.objects.remove(sw, do_unlink=True)
        export_kmesh(f'{outdir}/{self.name}.kmesh', objs, meta={'swatch': [round(float(uvs[0]), 5), round(1 - float(uvs[1]), 5)]})
        self.B.preview(objs)
        if preview: preview(self)


def tooth_row(seg, n, lo, hi, seed):
    """Heights for a jagged broken edge on a ring of seg vertices: n fangs of uneven size."""
    R = random.Random(seed); h = [0.] * seg; cuts = sorted(R.sample(range(seg), n))
    for k in range(n):
        a, b = cuts[k], cuts[(k + 1) % n] + (seg if k == n - 1 else 0); w = b - a
        if w < 2: continue
        pk = a + max(1, min(w - 1, int(round(w * R.uniform(.35, .65))))); H = R.uniform(lo, hi) * min(1., w / (seg / n))
        for i in range(a, b + 1):
            t = (i - a) / (pk - a) if i <= pk else (b - i) / (b - pk)
            h[i % seg] = max(h[i % seg], H * t ** 1.4 if i != a and i != b else 0.)
    return h


def fang_row(name, r_out, r_in, z0, mats3, seed, sign=1, n_hint=26, long=(.05, .15), lean=.22, wob=None, arc=(0., TAU), miss=.14):
    """Fangs standing on a broken rim: what is left of the wall above the break, each a long splinter with the glaze still on its face.
    They are separate slivers, so they can be as thin and as many as teeth should be without the pot's own mesh paying for it.
    sign +1 stands them up from z0, -1 hangs them down. lean: how far the tips tip inward, as a share of their length."""
    R = random.Random(seed); bm = bmesh.new(); a = arc[0]; step = (arc[1] - arc[0]) / n_hint
    while a < arc[1] - step * .4:
        w = step * R.uniform(.55, 1.25)
        if R.random() < miss: a += w * R.uniform(.6, 1.2); continue                                   # knocked out
        H = R.uniform(*long) * (.55 + .45 * R.random()) * (w / step) ** .5; tw = R.uniform(-.25, .25) * w; rows = []
        for t in (0., .34, .68, 1.):
            wf = max(.07, (1 - t) ** .85); ac = a + w / 2 + tw * t; k = wob(ac, z0) if wob else 1.
            ro = (r_out - lean * H * t ** 1.5) * k; ri = ro - (r_out - r_in) * (1 - .55 * t) * k; z = z0 + sign * H * t
            rows.append([bm.verts.new((math.sin(ac + sd * w * .5 * wf) * rr, -math.cos(ac + sd * w * .5 * wf) * rr, z)) for rr, sd in ((ro, -1), (ro, 1), (ri, 1), (ri, -1))])
        for j in range(3):
            for q, mi in ((0, 0), (1, 2), (2, 1), (3, 2)):                                            # outer face, flank, inner face, flank
                v = [rows[j][q], rows[j][(q + 1) % 4], rows[j + 1][(q + 1) % 4], rows[j + 1][q]]
                f = bm.faces.new(v if sign > 0 else v[::-1]); f.material_index = mi; f.smooth = mi != 2
        f = bm.faces.new(rows[3] if sign > 0 else rows[3][::-1]); f.material_index = 2
        a += w
    o = new_obj(name, bm)
    for m in mats3: o.data.materials.append(m)
    return o


def shell(name, outer, inner, seg, m_out, m_in, m_break, rim=None, wob=None, smooth_n=(16, 12), rim_sign=1):
    """A thick-walled thrown vessel. outer runs up the outside to the rim, inner from the rim down the inside.
    rim: per-vertex heights that break the rim into fangs (the raw clay shows on the broken edge)."""
    po = catmull(outer, smooth_n[0]); pi = catmull(inner, smooth_n[1])
    def w(last):
        def f(a, r, z, j, i):
            if wob: r *= wob(a, z)
            if rim and j == last: z += rim[i] * rim_sign
            return r, z
        return f
    o = lathe(name, po, seg, warp=w(len(po) - 1)); o.data.materials.append(m_out)
    i = lathe(name + '_i', pi, seg, warp=w(0)); i.data.materials.append(m_in)
    b = lathe(name + '_b', [po[-1], pi[0]], seg, warp=lambda a, r, z, j, k: ((r * (wob(a, z) if wob else 1)), z + (rim[k] * rim_sign if rim else 0))); b.data.materials.append(m_break)
    o = join([o, i, b], name); cleanup(o, 1e-4); return o


def half_shell(name, prof, a0, a1, seg=18, teeth=None, thick=.014, up=1., wob=None, smooth_n=0):
    """Half a thrown vessel split along its length, lying on its side: the axis runs forward (-Y), up is +Z.
    prof: [(r, t)] with t the distance forward. The shell covers angles a0..a1 round the axis (0 = up, radians).
    teeth: heights along the two long edges (len = samples), which run on round the curve as fangs.
    Slots: 0 outside, 1 inside, 2 the broken edge."""
    p = catmull(prof, smooth_n) if smooth_n else np.asarray(prof, float); n = len(p); ln = np.concatenate([[0], np.cumsum(np.hypot(*(p[1:] - p[:-1]).T))])
    if teeth is not None and len(teeth) != n: teeth = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(teeth)), teeth)
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('paint'); rows = []
    for j in range(n):
        r, t = p[j]; row = []
        for i in range(seg + 1):
            a = a0 + (a1 - a0) * i / seg; rr = r * (wob(a, t) if wob else 1.)
            if teeth is not None and (i == 0 or i == seg): a += (-1 if i == 0 else 1) * teeth[j] / max(rr, .02) * (1 if a1 > a0 else -1)
            row.append(bm.verts.new((math.sin(a) * rr, -t, math.cos(a) * rr * up)))
        rows.append(row)
    for j in range(n - 1):
        for i in range(seg):
            f = bm.faces.new((rows[j][i], rows[j + 1][i], rows[j + 1][i + 1], rows[j][i + 1]))
            for l, (u, v) in zip(f.loops, ((i / seg, ln[j]), (i / seg, ln[j + 1]), ((i + 1) / seg, ln[j + 1]), ((i + 1) / seg, ln[j]))): l[uvl].uv = (u, v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update(); o = new_obj(name, bm)
    # make sure the outside faces out before giving it thickness
    c = sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices); f0 = o.data.polygons[len(o.data.polygons) // 2]
    axis = Vector((0, f0.center.y, 0));
    if (f0.center - axis).dot(f0.normal) < 0:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    mod(o, 'SOLIDIFY', thickness=thick, offset=-1., material_offset=1, material_offset_rim=2, use_rim=True); smooth(o, math.radians(50)); return o


def strap(a, t):
    """Cross-section of a pulled handle: a thumb groove down the back."""
    d = (a + math.pi) % TAU - math.pi; return 1 - .30 * math.exp(-(d / .55) ** 2) + .10 * math.exp(-((abs(d) - .95) / .3) ** 2)


def lid_shell(name, inner, outer, seg, m_out, m_in, m_break, rim=None, wob=None, smooth_n=(10, 22)):
    """A thick-walled cover: inner runs from the apex down the inside to the rim, outer from the rim up the outside to the knob.
    rim: per-vertex lengths of the fangs that hang from the lower edge."""
    pi = catmull(inner, smooth_n[0]); po = catmull(outer, smooth_n[1]); rim = rim or [0.] * seg; w = wob or (lambda a, z: 1.)
    a = lathe(name + '_i', pi, seg, warp=lambda an, r, z, j, i: (r * w(an, z), z - (rim[i] if j == len(pi) - 1 else 0))); a.data.materials.append(m_in)
    b = lathe(name + '_b', [pi[-1], po[0]], seg, warp=lambda an, r, z, j, i: (r * w(an, z), z - rim[i])); b.data.materials.append(m_break)
    c = lathe(name + '_o', po, seg, warp=lambda an, r, z, j, i: (r * w(an, z), z - (rim[i] if j == 0 else 0))); c.data.materials.append(m_out)
    o = join([c, a, b], name); cleanup(o, 1e-4); return o


def jag(rx, rz, n, seed, long=.62, lop=.18, cz=0., side=.35):
    """Outline of a hole smashed through a pot wall, in the XZ plane: a lopsided oval whose edge keeps long sherds of the wall
    standing in from above and below like teeth. Returns [(x, z)]. `long` is the longest tooth as a share of the radius."""
    R = random.Random(seed); pts = []; ph = R.uniform(0, 6.28)
    for i in range(n):
        a0 = i / n * math.tau; a1 = (i + 1) / n * math.tau; am = (a0 + a1) / 2 + R.uniform(-.12, .12) * (a1 - a0)
        rad = lambda a: 1 + lop * math.sin(a + ph) + .07 * math.sin(a * 3 + ph * 2) + R.uniform(-.035, .035)
        up = abs(math.sin(am)) ** .6                                             # teeth stand from the top and bottom edges, the sides stay ragged
        L = long * R.uniform(.3, 1.) ** 1.6 * (side + (1 - side) * up) * (0. if R.random() < .2 else 1.)
        w = (a1 - a0) * R.uniform(.10, .21)
        for a, k in ((a0 + (a1 - a0) * .04, 1.), (am - w, 1. + R.uniform(-.03, .05)), (am + R.uniform(-.25, .25) * w, 1 - L), (am + w, 1. + R.uniform(-.03, .05))):
            r = rad(a) * k; pts.append((math.cos(a) * rx * r, cz + math.sin(a) * rz * r))
    return pts


def stamp(name, outline, y0, y1, mat=None):
    """Cutter: the outline (XZ) pushed through along Y from y0 to y1."""
    bm = bmesh.new(); a = [bm.verts.new((x, y0, z)) for x, z in outline]; b = [bm.verts.new((x, y1, z)) for x, z in outline]; n = len(a)
    fa = bm.faces.new(a); fb = bm.faces.new(b[::-1])
    for i in range(n): bm.faces.new((a[(i + 1) % n], a[i], b[i], b[(i + 1) % n]))
    bmesh.ops.triangulate(bm, faces=[fa, fb], ngon_method='EAR_CLIP'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = new_obj(name, bm)
    if mat: o.data.materials.append(mat)
    return o
