"""The harbour's sky: a clear afternoon with fair-weather cumulus piled over the horizon. Rendered once to panoramas."""
import sys, math, random; import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
from kit import *
from world import *
from nodes import G


def cloud_mat(name, density, sz=800.):
    """Water vapour, not a white solid: billows the size of the cloud's own lumps eat into it, and finer ones fray what is left."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); g = G(nt)
    out = nt.nodes.new('ShaderNodeOutputMaterial'); v = nt.nodes.new('ShaderNodeVolumePrincipled'); P = g.coord('Object')
    n = g.noise(P, 4.5 / sz, 5, .62) * .68 + g.noise(P, 19. / sz, 4, .6) * .32; d = g.ss(n, .45, .60) * density * 2.2
    v.inputs['Color'].default_value = (1, 1, 1, 1); v.inputs['Anisotropy'].default_value = .6
    nt.links.new(d.s, v.inputs['Density']); nt.links.new(v.outputs[0], out.inputs['Volume']); return m


def vor(name, scale, kind='VORONOI'):
    t = bpy.data.textures.new(name, kind); t.noise_scale = scale
    if kind == 'VORONOI': t.distance_metric = 'DISTANCE'; t.color_mode = 'INTENSITY'
    return t


def cumulus(name, loc, size, seed, towers=3):
    """Fair-weather cumulus: a broad flat-bottomed raft of lumps with a few towers boiling out of it, remeshed into one cauliflower."""
    R = random.Random(seed); bm = bmesh.new(); sx, sy, sz = size
    def lump(x, y, z, r): bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1.2, 1.2, 1., 1.)))
    for i in range(int(10 + sx / sz * 5)):
        a = R.uniform(0, TAU); q = math.sqrt(R.random()) * .46; r = R.uniform(.16, .27) * sz
        lump(math.cos(a) * q * sx, math.sin(a) * q * sy, r * .45, r)
    for k in range(towers):
        a = R.uniform(0, TAU); q = R.uniform(0, .26); x, y = math.cos(a) * q * sx, math.sin(a) * q * sy; z = .12 * sz; r = R.uniform(.24, .32) * sz; top = R.uniform(.6, 1.) * sz
        while z < top:
            lump(x, y, z, r); z += r * .75; x += R.gauss(0, .06) * sx + .03 * sx; y += R.gauss(0, .05) * sy; r *= R.uniform(.72, .92)
            if R.random() < .5: lump(x + R.gauss(0, .12) * sx, y + R.gauss(0, .12) * sy, z - r * .3, r * .8)
    o = new_obj(name, bm); o.rotation_euler = (0, 0, R.uniform(0, TAU)); apply_xf(o)
    mod(o, 'REMESH', mode='VOXEL', voxel_size=sz * .022)
    for sc, st in ((.30, .10), (.11, .05), (.04, .02)):
        mod(o, 'DISPLACE', texture=vor(name + 'v', sz * sc), strength=-sz * st, mid_level=.55, texture_coords='GLOBAL')
    mod(o, 'DISPLACE', texture=vor(name + 'c', sz * .5, 'CLOUDS'), strength=sz * .2, mid_level=.5, texture_coords='GLOBAL')
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); seen = set(); isl = []                     # crumbs the remesh broke off read as cotton balls: keep the cloud
    for v in bm.verts:
        if v.index in seen: continue
        st = [v]; grp = []; seen.add(v.index)
        while st:
            w = st.pop(); grp.append(w)
            for e in w.link_edges:
                u = e.other_vert(w)
                if u.index not in seen: seen.add(u.index); st.append(u)
        isl.append(grp)
    big = max(len(g_) for g_ in isl); bmesh.ops.delete(bm, geom=[v for g_ in isl if len(g_) < big * .25 for v in g_], context='VERTS'); bm.to_mesh(o.data); bm.free()
    for v in o.data.vertices: v.co.z = max(v.co.z, sz * .02 * math.sin(v.co.x / sz * 9) * math.sin(v.co.y / sz * 7))
    o.location = loc; o.data.materials.append(cloud_mat(name, 9. / sz, sz)); return o


def cirrus():
    """High ice cloud: long combed streaks, far above everything."""
    bpy.ops.mesh.primitive_plane_add(size=160000, location=(0, 0, 9500)); o = bpy.context.object; o.name = 'cirrus'
    m = bpy.data.materials.new('cirrus'); m.use_nodes = True; nt = m.node_tree; g = G(nt); b = nt.nodes['Principled BSDF']
    P = g.mapping(g.coord('Object'), scale=(1 / 9000., 1 / 50000., 1), rot=(0, 0, .5)); w = g.vm('ADD', P, g.vm('SCALE', g.noise(P, 1.2, 3, .6, out='Color'), scale=.55))
    a = g.ss(g.noise(w, 2.4, 6, .68), .52, .82) * g.ss(g.noise(g.vm('SCALE', g.coord('Object'), scale=1 / 30000.), 1., 2, .5), .42, .7) * .5
    b.inputs['Base Color'].default_value = (1, 1, 1, 1); b.inputs['Roughness'].default_value = 1.
    nt.links.new(a.s, b.inputs['Alpha']); b.inputs['Transmission Weight'].default_value = 0.; b.inputs['Emission Color'].default_value = (1, .97, .92, 1); b.inputs['Emission Strength'].default_value = .5
    o.data.materials.append(m); o.visible_shadow = False; return o


def build(seed=5):
    """A field of fair-weather cumulus on one flat base: a few near enough to stand high overhead with their grey undersides showing,
    the rest marching away to the horizon and shrinking as they go. The sun's own quarter of the sky is kept clear."""
    R = random.Random(seed); out = []; placed = []; sd = sun_dir(); saz = math.atan2(sd.x, sd.y); tries = 0
    while len(placed) < 36 and tries < 6000:
        tries += 1; d = 1700 * (24000 / 1700) ** R.random(); az = R.uniform(-math.pi, math.pi); sz = min(2600., R.lognormvariate(math.log(760), .45)) * (1 + d / 14000)
        sx = sz * R.uniform(1.8, 2.8); sy = sx * R.uniform(.6, .85); x, y = math.sin(az) * d, math.cos(az) * d
        if abs((az - saz + math.pi) % math.tau - math.pi) < .5 and d < 7000: continue
        if d < sx * .9 or any(math.hypot(x - q[0], y - q[1]) < (sx + q[2]) * .60 for q in placed): continue
        placed.append((x, y, sx)); out.append(cumulus('cu%d' % len(placed), (x, y, 1150 + R.uniform(-50, 50)), (sx, sy, sz), seed * 31 + len(placed), 1 + int(sz / 600)))
    out.append(cirrus()); return out


def sea_plane():
    """The open sea as the renders see it: dark, glossy, ruffled enough to smear the sun into a path of glitter."""
    bpy.ops.mesh.primitive_plane_add(size=120000, location=(0, 0, SEA)); o = bpy.context.object; o.name = 'sea'
    m = bpy.data.materials.new('sea'); m.use_nodes = True; nt = m.node_tree; g = G(nt); b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (.008, .045, .075, 1); b.inputs['Roughness'].default_value = .10; b.inputs['IOR'].default_value = 1.33
    P = g.coord('Object'); h = g.noise(P, .9, 4, .62) * .05 + g.noise(g.mapping(P, scale=(.06, .11, 1)), 1., 3, .6) * .5
    nt.links.new(g.bump(h, .35, 1.).s, b.inputs['Normal']); o.data.materials.append(m); return o


def write_sky(pano, out, n=1024):
    """Display sky: six tone-mapped faces in one KTX2 cube."""
    import envmap, bake
    faces = envmap.pano_to_cube(pano[..., :3], n, 2); ps = []
    for f, name in enumerate(envmap.FACES): p = f'{TMP}/sky_{name}.png'; save_png(p, tonemap(faces[f])); ps.append(p)
    envmap.write_cube_ktx(bake.BASISU, ps, out)


if __name__ == '__main__':
    q = int(sys.argv[sys.argv.index('--q') + 1]) if '--q' in sys.argv else 4
    sc = reset(48); sky_world(disc=True); sun_lamp(); cl = build(); sea_plane()
    print('clouds', len(cl), sum(tris(o) for o in cl)); sc.cycles.volume_bounces = 10; sc.cycles.max_bounces = 12; sc.cycles.transparent_max_bounces = 16
    pano(res=(4096 // q, 2048 // q)); render_exr(TMP + '/sky_full.exr', 48 if q < 3 else 28)
    a = load_exr(TMP + '/sky_full.exr'); print('zenith', a[4, 0, :3], 'horizon ahead', a[a.shape[0] // 2 - 6, a.shape[1] // 2, :3], 'max', a[..., :3].max())
    save_png(TMP + '/sky_full.png', tonemap(a[..., :3])); write_sky(a, SHIP + '/sky.ktx2', 1024 // q * 1 if q > 1 else 1024)
