"""Baking: mesh maps first (occlusion, edges), then the smart materials' channels, into one atlas per asset set."""
import bpy, os, time, sys, subprocess
import numpy as np
from kit import active, TMP, BASISU
from nodes import G, V
import mats



def new_image(name, size, srgb=False, fl=False):
    img = bpy.data.images.new(name, size, size, alpha=False, float_buffer=fl)
    img.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    return img


def px(img):
    a = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)[::-1]          # top row first


class Baker:
    def __init__(self, name, size=2048):
        self.name = name; self.size = size
        self.util = new_image(name + '_util', size, fl=True)
        self.im = {k: new_image(f'{name}_{k}', size, fl=True) for k in ('base', 'rme', 'csh', 'nrm')}
        self.out = {}; self.mpx = 16

    # ---- UVs
    def unwrap(self, objs, angle=66., margin=.004, weights=None):
        """One shared atlas for all objs. weights: {object name: texel density multiplier}."""
        self.mpx = max(2, int(self.size * margin * .45))       # objects bake one at a time: a margin wider than half the gap would paint over the neighbours
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            if 'atlas' not in o.data.uv_layers: o.data.uv_layers.new(name='atlas')
            o.data.uv_layers.active = o.data.uv_layers['atlas']; o.data.uv_layers['atlas'].active_render = True
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if weights:
            for o in objs: o.scale = [weights.get(o.name, 1.)] * 3
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=np.radians(angle), island_margin=margin, area_weight=0., correct_aspect=True, scale_to_bounds=False)
        bpy.ops.uv.select_all(action='SELECT')
        try: bpy.ops.uv.pack_islands(rotate=True, margin=margin, margin_method='FRACTION', shape_method='CONCAVE')
        except Exception as e: print('pack fallback', e); bpy.ops.uv.pack_islands(rotate=True, margin=margin)
        bpy.ops.object.mode_set(mode='OBJECT')
        if weights:
            for o in objs: o.scale = (1, 1, 1)

    # ---- baking
    def _targets(self, objs, img):
        for o in objs:
            for s in o.material_slots:
                nt = s.material.node_tree; nd = nt.nodes.get('_bake') or nt.nodes.new('ShaderNodeTexImage'); nd.name = '_bake'
                nd.image = img; nt.nodes.active = nd; nd.select = True
                uvn = nt.nodes.get('_bakeuv') or nt.nodes.new('ShaderNodeUVMap'); uvn.name = '_bakeuv'; uvn.uv_map = 'atlas'; nt.links.new(uvn.outputs[0], nd.inputs[0])

    def _run(self, objs, typ, samples, **kw):
        sc = bpy.context.scene; sc.cycles.samples = samples; sc.cycles.use_denoising = False; sc.render.bake.margin = self.mpx; sc.render.bake.margin_type = 'EXTEND'
        sc.render.bake.use_clear = False; sc.render.bake.target = 'IMAGE_TEXTURES'
        t = time.time()
        for o in objs:
            active(o); bpy.ops.object.bake(type=typ, **kw)
        print(f'  bake {typ} x{len(objs)} {samples}spp {time.time() - t:.1f}s'); sys.stdout.flush()

    def neutral(self):
        """No occlusion, no edges: lets unbaked materials render sensibly in the big pictures (light probe, previews)."""
        a = np.tile(np.array([1, 1, 0, 1], np.float32), self.size * self.size); self.util.pixels.foreach_set(a); self.util.update(); self.util.pack()

    def bake_util(self, objs, samples=24, local=True, wide=.25, tight=.035, bevel=.012, scale=1.):
        wide *= scale; tight *= scale; bevel *= scale
        """R: wide occlusion, G: tight occlusion, B: edge sharpness."""
        m, g = mats.new_mat('_util')
        col = g.call('ShaderNodeCombineXYZ', {0: g.ao(wide, 1, only_local=local), 1: g.ao(tight, 1, only_local=local), 2: g.edge(bevel, 2)})
        em = g.n('ShaderNodeEmission'); g.set(em.inputs[0], col); out = g.n('ShaderNodeOutputMaterial'); g.t.links.new(em.outputs[0], out.inputs[0])
        keep = [[s.material for s in o.material_slots] for o in objs]
        for o in objs:
            if not o.material_slots: o.data.materials.append(m)
            for s in o.material_slots: s.material = m
        self._targets(objs, self.util); self._run(objs, 'EMIT', samples)
        for o, ms in zip(objs, keep):
            for s, mm in zip(o.material_slots, ms): s.material = mm
        self.util.pack()  # keep it in memory for the materials that read it

    def _emit(self, objs, img, pick, samples=1):
        done = set(); undo = []
        for o in objs:
            for s in o.material_slots:
                m = s.material
                if m.name in done: continue
                done.add(m.name); nt = m.node_tree; g = G(nt); ch = mats.CHANNELS[m.name]
                def sock(k, default):
                    v = ch.get(k, default)
                    if isinstance(v, tuple) and len(v) == 2 and isinstance(v[0], str):
                        nd = nt.nodes[v[0]]; return V(g, next(x for x in nd.outputs if x.identifier == v[1]))
                    return v
                col = pick(sock, g)
                em = nt.nodes.new('ShaderNodeEmission'); g.set(em.inputs[0], col)
                out = nt.nodes[m['_out']]; old = out.inputs[0].links[0].from_socket; nt.links.new(em.outputs[0], out.inputs[0]); undo.append((nt, out, old))
        self._targets(objs, img); self._run(objs, 'EMIT', samples)
        for nt, out, old in undo: nt.links.new(old, out.inputs[0])

    def bake(self, objs, samples=4):
        z = 0.
        self._emit(objs, self.im['base'], lambda s, g: s('base', (.5, .5, .5)), samples)
        self._emit(objs, self.im['rme'], lambda s, g: g.call('ShaderNodeCombineXYZ', {0: s('rough', .5), 1: s('metal', z), 2: s('emit', z)}), samples)
        self._emit(objs, self.im['csh'], lambda s, g: g.call('ShaderNodeCombineXYZ', {0: s('crack', 1.), 1: s('skin', 1.), 2: s('height', z) * 100. + .5}), samples)
        self._targets(objs, self.im['nrm'])
        self._run(objs, 'NORMAL', samples, normal_space='OBJECT', normal_r='POS_X', normal_g='POS_Z', normal_b='NEG_Y')
        bpy.context.scene.cycles.use_denoising = True

    # ---- lighting
    def bake_light(self, objs, size=1024, samples=96, lmax=2.):
        """Lightmap on the atlas. RGB: light that does not come straight from the sun (sky and all bounces) per unit of albedo, stored as
        sqrt(x / lmax). A: how much of the sun's disc each texel sees. Expects a lamp object 'sun' and a world with a Background node."""
        sc = bpy.context.scene; sun = bpy.data.objects['sun']; bg = sc.world.node_tree.nodes['Background']; s0 = bg.inputs[1].default_value
        im = {k: new_image(f'{self.name}_l{k}', size, fl=True) for k in ('sky', 'bnc', 'lit', 'open')}
        def run(k, typ, **kw):
            self._targets(objs, im[k]); sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.bake.margin = max(2, self.mpx * size // self.size); sc.render.bake.margin_type = 'EXTEND'
            sc.render.bake.use_clear = False; sc.render.bake.target = 'IMAGE_TEXTURES'; t = time.time()
            for o in objs: active(o); bpy.ops.object.bake(type=typ, **kw)
            print(f'  light {k} {time.time() - t:.1f}s'); sys.stdout.flush()
        # the diffuse passes see nothing on bare metal, so a gold seam would bake as a slit of darkness: light metal as if it were ware
        held = []
        for m in {m for o in objs for m in o.data.materials if m and m.node_tree}:
            for nd in m.node_tree.nodes:
                if nd.type == 'BSDF_PRINCIPLED':
                    i = nd.inputs['Metallic']; src = [l.from_socket for l in i.links]
                    for l in list(i.links): m.node_tree.links.remove(l)
                    held.append((m, i, src, i.default_value)); i.default_value = 0.
        sun.hide_render = True; run('sky', 'DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
        sun.hide_render = False; bg.inputs[1].default_value = 0.; run('bnc', 'DIFFUSE', pass_filter={'INDIRECT'})
        mb = sc.cycles.max_bounces; sc.cycles.max_bounces = 0; run('lit', 'DIFFUSE', pass_filter={'DIRECT'})
        sun.data.use_shadow = False; run('open', 'DIFFUSE', pass_filter={'DIRECT'}); sun.data.use_shadow = True
        sc.cycles.max_bounces = mb; bg.inputs[1].default_value = s0
        for m, i, src, v in held:
            i.default_value = v
            for so in src: m.node_tree.links.new(so, i)
        a = px(im['sky'])[..., :3] + px(im['bnc'])[..., :3]; lit = px(im['lit'])[..., :3].sum(2); op = px(im['open'])[..., :3].sum(2)
        vis = np.where(op > 1e-3, lit / np.maximum(op, 1e-3), 0.)
        self.light = np.dstack([np.sqrt(np.clip(a / lmax, 0, 1)), np.clip(vis, 0, 1)])
        for i in im.values(): bpy.data.images.remove(i)
        return self.light

    def save_light(self, outdir, ktx=True):
        from PIL import Image
        p = os.path.join(TMP, f'{self.name}_l.png'); Image.fromarray((self.light * 255 + .5).astype(np.uint8), 'RGBA').save(p); self.out['l'] = p
        if ktx: to_ktx(p, os.path.join(outdir, f'{self.name}_l.ktx2'), srgb=False)

    # ---- to disk
    def save(self, outdir, ktx=True, sizes=None):
        """Writes <name>_c (colour + skin mask), _n (object normal in game axes + crack field), _m (AO, roughness, metal, heat)."""
        from PIL import Image
        os.makedirs(outdir, exist_ok=True)
        u = px(self.util); base = px(self.im['base']); rme = px(self.im['rme']); csh = px(self.im['csh']); nrm = px(self.im['nrm'])
        def srgb(x): x = np.clip(x, 0, 1); return np.where(x < .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
        c = np.dstack([srgb(base[..., :3]), csh[..., 1:2]])
        n = np.dstack([nrm[..., :3], csh[..., 0:1]])
        m = np.dstack([u[..., 0:1], rme[..., 0:1], rme[..., 1:2], rme[..., 2:3]])
        for k, a in (('c', c), ('n', n), ('m', m)):
            p = os.path.join(TMP, f'{self.name}_{k}.png'); im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
            if sizes and k in sizes and sizes[k] != self.size: im = Image.merge('RGBA', [ch.resize((sizes[k], sizes[k]), Image.LANCZOS) for ch in im.split()])   # channel by channel: alpha here is data, not coverage
            im.save(p); self.out[k] = p
            if ktx: to_ktx(p, os.path.join(outdir, f'{self.name}_{k}.ktx2'), srgb=(k == 'c'))
        return self.out

    # ---- look at the result the way the game will: low poly + baked maps only
    def preview_material(self):
        m, g = mats.new_mat(self.name + '_pv'); uv = g.uv('atlas')
        ims = {}
        for k in ('c', 'n', 'm'):
            im = bpy.data.images.load(self.out[k]); im.colorspace_settings.name = 'sRGB' if k == 'c' else 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'; ims[k] = im
        cn = g.n('ShaderNodeTexImage', image=ims['c']); g.set(cn.inputs[0], uv)
        nn = g.n('ShaderNodeTexImage', image=ims['n']); g.set(nn.inputs[0], uv)
        mn = g.n('ShaderNodeTexImage', image=ims['m']); g.set(mn.inputs[0], uv)
        r, gg, b = g.xyz(V(g, nn.outputs[0]))
        nv = g.vec(r * 2 - 1, -(b * 2 - 1), gg * 2 - 1)
        nw = g.call('ShaderNodeVectorTransform', {0: nv}, vector_type='NORMAL', convert_from='OBJECT', convert_to='WORLD')
        sep = g.n('ShaderNodeSeparateColor'); g.set(sep.inputs[0], V(g, mn.outputs[0]))
        ao = V(g, sep.outputs[0])
        base = g.mix(1., V(g, cn.outputs[0]), V(g, cn.outputs[0]))
        bs = g.n('ShaderNodeBsdfPrincipled'); out = g.n('ShaderNodeOutputMaterial')
        g.set(bs.inputs['Base Color'], base); g.set(bs.inputs['Roughness'], V(g, sep.outputs[1])); g.set(bs.inputs['Metallic'], V(g, sep.outputs[2])); g.set(bs.inputs['Normal'], nw)
        g.set(bs.inputs['Emission Color'], (1., .30, .04)); g.set(bs.inputs['Emission Strength'], (V(g, mn.outputs[1]) ** 2.2) * 5.)
        g.t.links.new(bs.outputs[0], out.inputs[0]); return m

    def preview(self, objs):
        m = self.preview_material()
        for o in objs:
            o.data.materials.clear(); o.data.materials.append(m)
            for p in o.data.polygons: p.material_index = 0
        return m


def to_ktx(png, out, srgb=True, uastc=True, quality=2, rdo=1.0):
    """UASTC keeps normals and gloss clean and transcodes to ASTC on the headset; RDO + zstd keeps the download small."""
    d = os.path.dirname(out); args = [BASISU, '-ktx2', '-mipmap', '-output_file', out]
    if uastc: args += ['-uastc', '-uastc_level', str(quality), '-uastc_rdo_l', str(rdo)]
    else: args += ['-q', '200', '-comp_level', '2']
    if not srgb: args += ['-linear']
    args += ['-mip_srgb' if srgb else '-mip_linear', png]
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode or not os.path.exists(out): print('basisu failed', r.stdout[-400:], r.stderr[-400:])
    else: print('  ktx', os.path.basename(out), os.path.getsize(out) // 1024, 'KB')
