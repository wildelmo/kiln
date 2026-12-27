"""Shared scaffolding for creature assets: part pivots come from the game's rig, geometry and textures are made here."""
import json, math, random
import bpy, bmesh
import numpy as np
from kit import *
import mats
from bake import Baker

SPEC = json.load(open('/home/claude/art/ref/species.json'))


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
