"""Static scenery sets. A set is a group of world-space meshes that share one texture atlas (colour, normal, masks) and one lightmap."""
import json, math, random
import bpy, bmesh
import numpy as np
from kit import *
import mats
from bake import Baker


class Set:
    def __init__(self, name, size=2048, scale=1.):
        self.name = name; self.B = Baker(name, size); self.objs = []; self.w = {}; self.own = set(); self.scale = scale; self.U = self.B.util

    def add(self, o, weight=1., own_uv=False, name=None):
        """own_uv: the mesh already carries its 'atlas' layout and is left out of the automatic unwrap."""
        if name: o.name = name; o.data.name = name
        apply_xf(o); self.objs.append(o); self.w[o.name] = weight
        if own_uv: self.own.add(o.name)
        return o

    def bake(self, outdir, samples=2, angle=66., sizes=None, margin=.003):
        for o in self.objs: triangulate(o)
        auto = [o for o in self.objs if o.name not in self.own]
        if auto: self.B.unwrap(auto, angle=angle, weights=self.w, margin=margin)
        print(self.name, 'tris', sum(tris(o) for o in self.objs), {o.name: tris(o) for o in self.objs})
        self.B.bake_util(self.objs, scale=self.scale); self.B.bake(self.objs, samples); self.B.save(outdir, sizes=sizes)
        self.B.preview(self.objs)

    def light(self, outdir, size=1024, samples=96):
        self.B.bake_light(self.objs, size, samples); self.B.save_light(outdir)

    def export(self, outdir, meta=None):
        export_kmesh(f'{outdir}/{self.name}.kmesh', self.objs, world=True, meta=meta, merge=self.name)
