"""A tiny expression language over Blender shader nodes, so materials read like formulas."""
import bpy


class G:
    """Graph builder for one node tree."""
    def __init__(self, tree):
        self.t = tree; self.x = 0

    def n(self, kind, **props):
        nd = self.t.nodes.new(kind); self.x += 30; nd.location = (self.x, 0)
        for k, v in props.items(): setattr(nd, k, v)
        return nd

    def set(self, sock, v):
        if isinstance(v, V): self.t.links.new(v.s, sock)
        elif v is None: pass
        elif hasattr(sock, 'default_value'):
            dv = sock.default_value
            if hasattr(dv, '__len__') and not hasattr(v, '__len__'): v = [v] * len(dv) if len(dv) != 4 else [v, v, v, 1]
            elif hasattr(dv, '__len__') and len(dv) == 4 and len(v) == 3: v = [*v, 1]
            sock.default_value = v

    def call(self, kind, ins=None, out=0, **props):
        nd = self.n(kind, **props)
        for k, v in (ins or {}).items(): self.set(nd.inputs[k], v)
        return V(self, nd.outputs[out]) if out is not None else nd

    # ---- maths
    def m(self, op, a, b=None, c=None, clamp=False):
        nd = self.n('ShaderNodeMath', operation=op, use_clamp=clamp); self.set(nd.inputs[0], a)
        if b is not None: self.set(nd.inputs[1], b)
        if c is not None: self.set(nd.inputs[2], c)
        return V(self, nd.outputs[0])

    def vm(self, op, a, b=None, out=0, scale=None):
        nd = self.n('ShaderNodeVectorMath', operation=op); self.set(nd.inputs[0], a)
        if b is not None: self.set(nd.inputs[1], b)
        if scale is not None: self.set(nd.inputs['Scale'], scale)
        return V(self, nd.outputs[out])

    def mix(self, f, a, b):  # colours / vectors
        nd = self.n('ShaderNodeMix', data_type='RGBA', clamp_factor=True); self.set(nd.inputs[0], f); self.set(nd.inputs[6], a); self.set(nd.inputs[7], b)
        return V(self, nd.outputs[2])

    def lerp(self, f, a, b):  # floats
        nd = self.n('ShaderNodeMix', data_type='FLOAT', clamp_factor=True); self.set(nd.inputs[0], f); self.set(nd.inputs[2], a); self.set(nd.inputs[3], b)
        return V(self, nd.outputs[0])

    def ss(self, x, lo, hi):  # smoothstep
        nd = self.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); self.set(nd.inputs[0], x); self.set(nd.inputs[1], lo); self.set(nd.inputs[2], hi)
        return V(self, nd.outputs[0])

    def lin(self, x, lo, hi, a=0., b=1.):
        nd = self.n('ShaderNodeMapRange', interpolation_type='LINEAR', clamp=True)
        for i, v in enumerate((x, lo, hi, a, b)): self.set(nd.inputs[i], v)
        return V(self, nd.outputs[0])

    def ramp(self, x, stops, interp='LINEAR'):
        nd = self.n('ShaderNodeValToRGB'); cr = nd.color_ramp; cr.interpolation = interp
        while len(cr.elements) < len(stops): cr.elements.new(.5)
        for e, (p, c) in zip(cr.elements, stops): e.position = p; e.color = (*c, 1) if len(c) == 3 else c
        self.set(nd.inputs[0], x); return V(self, nd.outputs[0])

    # ---- inputs
    def geo(self, name): return V(self, self.n('ShaderNodeNewGeometry').outputs[name])
    def coord(self, name='Object'): return V(self, self.n('ShaderNodeTexCoord').outputs[name])
    def uv(self, name): return V(self, self.n('ShaderNodeUVMap', uv_map=name).outputs[0])
    def attr(self, name, out='Fac'):
        nd = self.n('ShaderNodeAttribute', attribute_name=name); return V(self, nd.outputs[out])
    def xyz(self, v):
        nd = self.n('ShaderNodeSeparateXYZ'); self.set(nd.inputs[0], v); return [V(self, o) for o in nd.outputs]
    def vec(self, x=0., y=0., z=0.):
        nd = self.n('ShaderNodeCombineXYZ')
        for i, v in enumerate((x, y, z)): self.set(nd.inputs[i], v)
        return V(self, nd.outputs[0])
    def mapping(self, v, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
        nd = self.n('ShaderNodeMapping'); self.set(nd.inputs[0], v); nd.inputs[1].default_value = loc; nd.inputs[2].default_value = rot; nd.inputs[3].default_value = scale
        return V(self, nd.outputs[0])

    # ---- textures
    def noise(self, v, scale=5., detail=4., rough=.55, lac=2., dist=0., out='Fac', w=None, dim='3D', typ=None):
        nd = self.n('ShaderNodeTexNoise', noise_dimensions=dim)
        if typ: nd.noise_type = typ
        self.set(nd.inputs['Vector'], v)
        if w is not None: self.set(nd.inputs['W'], w)
        self.set(nd.inputs['Scale'], scale); self.set(nd.inputs['Detail'], detail); self.set(nd.inputs['Roughness'], rough); self.set(nd.inputs['Lacunarity'], lac); self.set(nd.inputs['Distortion'], dist)
        return V(self, nd.outputs[0 if out == 'Fac' else 1])

    def voronoi(self, v, scale=5., feature='F1', out='Distance', rand=1., dist='EUCLIDEAN', detail=0., smooth=None):
        nd = self.n('ShaderNodeTexVoronoi', feature=feature, distance=dist); self.set(nd.inputs['Vector'], v); self.set(nd.inputs['Scale'], scale); self.set(nd.inputs['Randomness'], rand)
        if 'Detail' in nd.inputs: self.set(nd.inputs['Detail'], detail)
        if smooth is not None and 'Smoothness' in nd.inputs: self.set(nd.inputs['Smoothness'], smooth)
        return V(self, nd.outputs[out])

    def wave(self, v, scale=5., dist=0., detail=2., dscale=1., typ='BANDS', dirn='Z', profile='SIN'):
        nd = self.n('ShaderNodeTexWave', wave_type=typ, wave_profile=profile)
        if typ == 'BANDS': nd.bands_direction = dirn
        else: nd.rings_direction = dirn
        self.set(nd.inputs['Vector'], v); self.set(nd.inputs['Scale'], scale); self.set(nd.inputs['Distortion'], dist); self.set(nd.inputs['Detail'], detail); self.set(nd.inputs['Detail Scale'], dscale)
        return V(self, nd.outputs['Fac'])

    def image(self, img, v=None, out='Color', interp='Linear', ext='REPEAT'):
        nd = self.n('ShaderNodeTexImage', image=img, interpolation=interp, extension=ext)
        if v is not None: self.set(nd.inputs[0], v)
        return V(self, nd.outputs[out])

    def ao(self, dist=.2, samples=16, inside=False, only_local=False):
        nd = self.n('ShaderNodeAmbientOcclusion', samples=samples, inside=inside, only_local=only_local); nd.inputs['Distance'].default_value = dist
        return V(self, nd.outputs['AO'])

    def edge(self, radius=.01, samples=6):
        """0 on flat faces, towards 1 on sharp edges (convex or concave), from the Bevel node."""
        nd = self.n('ShaderNodeBevel', samples=samples); nd.inputs['Radius'].default_value = radius
        d = self.vm('DOT_PRODUCT', V(self, nd.outputs[0]), self.geo('Normal'), out='Value')
        return (1 - d)

    def bump(self, h, strength=1., dist=.01, normal=None):
        nd = self.n('ShaderNodeBump'); self.set(nd.inputs['Strength'], strength); self.set(nd.inputs['Distance'], dist); self.set(nd.inputs['Height'], h)
        if normal is not None: self.set(nd.inputs['Normal'], normal)
        return V(self, nd.outputs[0])


class V:
    def __init__(self, g, s): self.g = g; self.s = s
    def __add__(self, o): return self.g.m('ADD', self, o)
    __radd__ = __add__
    def __sub__(self, o): return self.g.m('SUBTRACT', self, o)
    def __rsub__(self, o): return self.g.m('SUBTRACT', o, self)
    def __mul__(self, o): return self.g.m('MULTIPLY', self, o)
    __rmul__ = __mul__
    def __truediv__(self, o): return self.g.m('DIVIDE', self, o)
    def __neg__(self): return self.g.m('MULTIPLY', self, -1.)
    def __pow__(self, o): return self.g.m('POWER', self, o)
    def max(self, o): return self.g.m('MAXIMUM', self, o)
    def min(self, o): return self.g.m('MINIMUM', self, o)
    def abs(self): return self.g.m('ABSOLUTE', self)
    def sat(self): return self.g.m('ADD', self, 0., clamp=True)
    def gt(self, o): return self.g.m('GREATER_THAN', self, o)
    def lt(self, o): return self.g.m('LESS_THAN', self, o)
