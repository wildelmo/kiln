"""KILN art kit: helpers for building, texturing, baking and exporting assets with Blender (bpy) headless.
Blender is Z up; the game is Y up with creatures facing +Z. The glTF exporter maps Blender (x, y, z) to game (x, z, -y),
so model creatures facing -Y in Blender."""
import bpy, bmesh, math, os, sys, time
import numpy as np
from mathutils import Vector, Matrix, Euler, noise

TAU = math.tau
from paths import ART, REPO, SHIP, RIG, TMP, BASISU
ROOT = ART
OUT = os.path.join(REPO, 'assets')


def device(sc):
    """Render on the graphics card when there is one. KILN_DEVICE = OPTIX, CUDA, HIP, METAL, ONEAPI or CPU picks; unset, the first that works."""
    want = os.environ.get('KILN_DEVICE', '').upper(); sc.cycles.device = 'CPU'
    if want == 'CPU': return 'CPU'
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        for kind in ([want] if want else ['OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI']):
            try: pr.compute_device_type = kind; pr.refresh_devices()
            except Exception: continue
            devs = [d for d in pr.devices if d.type == kind]
            if devs:
                for d in pr.devices: d.use = d.type == kind
                sc.cycles.device = 'GPU'; return kind + ' ' + ', '.join(d.name for d in devs)
    except Exception as e: print('no graphics card for cycles:', e)
    return 'CPU'


def reset(samples=32):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    print('cycles device', device(sc), flush=True)
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.render.threads_mode = 'AUTO'
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'PNG'
    return sc


def active(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    return o


def new_obj(name, bm=None, mesh=None):
    me = mesh or bpy.data.meshes.new(name)
    if bm is not None:
        bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def smooth(o, angle=None):
    for p in o.data.polygons: p.use_smooth = True
    if angle is not None:
        active(o); bpy.ops.object.shade_auto_smooth(angle=angle)
    return o


def mod(o, kind, apply=True, **kw):
    m = o.modifiers.new(kind.lower(), kind)
    for k, v in kw.items(): setattr(m, k, v)
    if apply:
        active(o); bpy.ops.object.modifier_apply(modifier=m.name)
    return m


def join(objs, name=None):
    objs = [o for o in objs if o]
    active(objs[0])
    for o in objs: o.select_set(True)
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    if name: o.name = name; o.data.name = name
    return o


def dup(o, name=None):
    n = o.copy(); n.data = o.data.copy(); bpy.context.scene.collection.objects.link(n)
    if name: n.name = name
    return n


def apply_xf(o):
    active(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o


def catmull(pts, n):
    """Catmull-Rom through points of any dimension, n samples."""
    pts = np.asarray(pts, float); m = len(pts) - 1; out = []
    for i in range(n + 1):
        f = i / n * m; k = min(m - 1, int(f)); t = f - k
        a, b, c, d = pts[max(0, k - 1)], pts[k], pts[k + 1], pts[min(m, k + 2)]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


def lathe(name, prof, seg=64, smooth_n=0, wob=None, close_bottom=False, close_top=False, uv_scale=1.0, warp=None):
    """Turn a profile [(r, z), ...] (bottom to top, outer wall going up; continue over the rim and down the inside for a thick wall)
    into a mesh. wob(a, z, t) scales the radius. Stores a 'paint' UV: u = turn 0..1, v = arc length along the profile (metres * uv_scale)."""
    p = catmull(prof, smooth_n) if smooth_n else np.asarray(prof, float)
    n = len(p); ln = np.concatenate([[0], np.cumsum(np.hypot(*(p[1:] - p[:-1]).T))])
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('paint'); rings = []
    for j in range(n):
        ring = []
        for i in range(seg):
            a = i / seg * TAU; r = p[j, 0] * (wob(a, p[j, 1], j / (n - 1)) if wob else 1); z = p[j, 1]
            if warp: r, z = warp(a, r, z, j, i)
            ring.append(bm.verts.new((math.sin(a) * r, -math.cos(a) * r, z)))
        rings.append(ring)
    for j in range(n - 1):
        for i in range(seg):
            i2 = (i + 1) % seg
            f = bm.faces.new((rings[j][i], rings[j][i2], rings[j + 1][i2], rings[j + 1][i]))
            us = [(i / seg, ln[j]), ((i + 1) / seg, ln[j]), ((i + 1) / seg, ln[j + 1]), (i / seg, ln[j + 1])]
            for l, (u, v) in zip(f.loops, us): l[uvl].uv = (u, v * uv_scale)
    if close_bottom: bm.faces.new(reversed(rings[0]))
    if close_top: bm.faces.new(rings[-1])
    bm.normal_update()
    o = new_obj(name, bm); smooth(o); return o


def tube(name, pts, seg=12, sub=24, cap=True, flat=1.0, shape=None):
    """Swept tube through [(x, y, z, r), ...] with rounded ends. shape(a, t) scales the radius round the section (a) and along it (t)."""
    q = catmull(pts, sub); P = q[:, :3]; Rr = q[:, 3]
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    nr = np.array([0, 0, 1.0]) if abs(T[0][2]) < .9 else np.array([1.0, 0, 0]); nr = np.cross(nr, T[0]); nr /= np.linalg.norm(nr)
    bm = bmesh.new(); rings = []; uvl = bm.loops.layers.uv.new('paint'); ln = np.concatenate([[0], np.cumsum(np.linalg.norm(P[1:] - P[:-1], axis=1))]); vs = []
    ext = 3 if cap else 0
    for jj in range(-ext, sub + 1 + ext):
        j = min(max(jj, 0), sub); k = 1.0; off = 0.0
        if jj < 0: e = -jj / ext; k = math.sqrt(max(0, 1 - e * e)); off = -e
        elif jj > sub: e = (jj - sub) / ext; k = math.sqrt(max(0, 1 - e * e)); off = e
        if jj >= 0 and jj <= sub:
            nr = nr - T[j] * np.dot(nr, T[j]); nr /= np.linalg.norm(nr)
        B = np.cross(T[j], nr); ring = []
        for i in range(seg):
            a = i / seg * TAU; r = Rr[j] * max(k, .02) * (shape(a, j / sub) if shape else 1.)
            ring.append(bm.verts.new(P[j] + nr * math.cos(a) * r + B * math.sin(a) * r * flat + T[j] * off * Rr[j] * .8))
        rings.append(ring); vs.append(ln[j])
    for j in range(len(rings) - 1):
        for i in range(seg):
            i2 = (i + 1) % seg; f = bm.faces.new((rings[j][i], rings[j][i2], rings[j + 1][i2], rings[j + 1][i]))
            for l, (u, v) in zip(f.loops, ((i / seg, vs[j]), ((i + 1) / seg, vs[j]), ((i + 1) / seg, vs[j + 1]), (i / seg, vs[j + 1]))): l[uvl].uv = (u, v)
    if cap: bm.faces.new(reversed(rings[0])); bm.faces.new(rings[-1])
    bm.normal_update(); o = new_obj(name, bm); smooth(o); return o


def sherd(name, line, width, thick=.014, curl=.5, seed=0, nu=6, nv=14, mats_idx=(0, 0, 1), out=(1, 0, 0)):
    """A curved fragment of vessel wall following line [(x, y, z), ...] from its root to a point.
    Faces get material slots mats_idx = (outer, inner, broken edge). out: which way the glazed face looks."""
    import random as _r
    R = _r.Random(seed); c = catmull([(*p, 0) for p in line], nv + 1)[:, :3]; T = np.gradient(c, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    out = np.array(out, float); jag = [R.uniform(-.18, .12) for _ in range(2 * (nv + 1))]; notch = R.randrange(min(3, nv // 2), max(nv - 3, nv // 2 + 1)), R.choice((0, 1))
    top, bot = [], []; bm = bmesh.new(); uvl = bm.loops.layers.uv.new('paint')
    for j in range(nv + 1):
        v = j / nv; nrm = out - T[j] * np.dot(out, T[j]); nrm /= np.linalg.norm(nrm); side = np.cross(T[j], nrm)
        hw = width / 2 * (min(1., .55 + v * 4.) if v < .12 else (1 - v) ** .75) ; rt, rb = [], []
        for i in range(nu + 1):
            u = i / nu * 2 - 1; e = abs(u) > .99; k = 1 + (jag[j * 2 + (u > 0)] if e else 0)
            if e and j == notch[0] and (u > 0) == notch[1]: k -= .35
            p = c[j] + side * u * hw * k - nrm * curl * (u * u) * hw * .5; th = thick * (1 - .6 * v)
            rt.append(bm.verts.new(p + nrm * th / 2)); rb.append(bm.verts.new(p - nrm * th / 2))
        top.append(rt); bot.append(rb)
    def quad(a, b, cc, d, mi):
        f = bm.faces.new((a, b, cc, d)); f.material_index = mi
        for l in f.loops: l[uvl].uv = (l.vert.co.y * 4, l.vert.co.z * 4)
    for j in range(nv):
        for i in range(nu):
            quad(top[j][i], top[j][i + 1], top[j + 1][i + 1], top[j + 1][i], mats_idx[0]); quad(bot[j][i + 1], bot[j][i], bot[j + 1][i], bot[j + 1][i + 1], mats_idx[1])
        quad(top[j][0], top[j + 1][0], bot[j + 1][0], bot[j][0], mats_idx[2]); quad(top[j + 1][nu], top[j][nu], bot[j][nu], bot[j + 1][nu], mats_idx[2])
    for i in range(nu): quad(top[0][i + 1], top[0][i], bot[0][i], bot[0][i + 1], mats_idx[2]); quad(top[nv][i], top[nv][i + 1], bot[nv][i + 1], bot[nv][i], mats_idx[2])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update(); o = new_obj(name, bm); smooth(o, math.radians(50)); return o


def uv_mul(o, layer, su, sv):
    for d in o.data.uv_layers[layer].data: d.uv = (d.uv[0] * su, d.uv[1] * sv)


def uv_planar(o, layer, fn):
    """fn(position) -> (u, v), per vertex."""
    if layer not in o.data.uv_layers: o.data.uv_layers.new(name=layer)
    uv = o.data.uv_layers[layer].data
    for l in o.data.loops: uv[l.index].uv = fn(o.data.vertices[l.vertex_index].co)


def blob(name, r=1.0, sub=3, noise_amp=.25, noise_scale=1.5, seed=0, scale=(1, 1, 1), loc=(0, 0, 0)):
    """A lumpy closed stone, used as a boolean cutter for breaks and as rubble."""
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts:
        n = noise.noise(v.co * noise_scale + Vector((seed * 7.1, seed * 3.3, seed * 1.7)))
        n2 = noise.noise(v.co * noise_scale * 3.1 + Vector((seed * 2.1, 5, seed)))
        v.co *= 1 + noise_amp * n + noise_amp * .35 * n2
    for v in bm.verts: v.co = Vector((v.co.x * scale[0], v.co.y * scale[1], v.co.z * scale[2])) + Vector(loc)
    bm.normal_update(); return new_obj(name, bm)


def sculpt(name, balls, res=.05, voxel=None, relax=6, tris_max=None, noise_amp=0., noise_scale=1., seed=0, melt=1.):
    """Model a soft form as a sculptor builds it up in clay: balls = [(x, y, z, rx, ry, rz[, (ex, ey, ez)])], ellipsoids given by their
    half-axes (and an optional rotation, Euler radians) that melt into one another where they meet. A negative rx carves instead.
    The surface of a ball on its own lies on those half-axes. melt: 1 = the masses run together like wet clay, 0 = they stay distinct
    with a crease between them (muscle laid on muscle)."""
    f = .90 - .325 * melt; stiff = 8.; thr = stiff * (1 - f * f) ** 3
    mb = bpy.data.metaballs.new(name); mb.resolution = res; mb.render_resolution = res; mb.threshold = thr
    for b in balls:
        e = mb.elements.new(type='ELLIPSOID'); e.co = b[:3]; neg = b[3] < 0; rx, ry, rz = abs(b[3]), b[4], b[5]; m = max(rx, ry, rz)
        e.radius = m / f; e.size_x, e.size_y, e.size_z = rx / m, ry / m, rz / m; e.stiffness = stiff; e.use_negative = neg
        if len(b) > 6: e.rotation = Euler(b[6]).to_quaternion()
    mo = bpy.data.objects.new(name + '_mb', mb); bpy.context.scene.collection.objects.link(mo); bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(mo.evaluated_get(dg)); bpy.data.objects.remove(mo, do_unlink=True); bpy.data.metaballs.remove(mb)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.clear()
    if voxel: mod(o, 'REMESH', mode='VOXEL', voxel_size=voxel, use_smooth_shade=True)
    if relax: mod(o, 'SMOOTH', factor=.5, iterations=relax)
    if noise_amp: displace_noise(o, noise_amp, noise_scale, seed)
    if tris_max and tris(o) > tris_max: mod(o, 'DECIMATE', ratio=tris_max / tris(o))
    return smooth(o) or o


def fuse(name, objs, voxel=.3, relax=4, tris_max=None, noise_amp=0., noise_scale=1., seed=0):
    """Weld overlapping solids into one skin. Where they meet there is a crease, not a blend: slabs of muscle laid on a barrel.
    The counterpart of sculpt(), which melts its masses together."""
    o = join(objs, name); mod(o, 'REMESH', mode='VOXEL', voxel_size=voxel, use_smooth_shade=True)
    if relax: mod(o, 'SMOOTH', factor=.5, iterations=relax)
    if noise_amp: displace_noise(o, noise_amp, noise_scale, seed)
    if tris_max and tris(o) > tris_max: mod(o, 'DECIMATE', ratio=tris_max / tris(o))
    o.data.materials.clear(); return smooth(o) or o


def loft(name, rings, seg=28, sub=5, cap=True, twist=0.):
    """A limb through cross-sections [(x, y, z, a, b[, n])]: centre, half-width, half-depth and squareness of each section
    (2 = an ellipse, 4 = a slab with round corners). The width lies along world X where the path allows it."""
    R = np.array([list(r[:5]) + [r[5] if len(r) > 5 else 2.6] for r in rings], float); m = sub * (len(R) - 1) + 1
    t = np.linspace(0, len(R) - 1, m); i0 = np.clip(t.astype(int), 0, len(R) - 2); f = (t - i0)[:, None]; f = f * f * (3 - 2 * f) * .5 + f * .5
    Q = R[i0] * (1 - f) + R[i0 + 1] * f; P = Q[:, :3]
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    bm = bmesh.new(); out = []; ext = 3 if cap else 0
    for jj in range(-ext, m + ext):
        j = min(max(jj, 0), m - 1); k, off = 1., 0.
        if jj < 0: e = -jj / ext; k = math.sqrt(max(0, 1 - e * e)); off = -e
        elif jj >= m: e = (jj - m + 1) / ext; k = math.sqrt(max(0, 1 - e * e)); off = e
        X = np.array([1., 0, 0]) - T[j] * T[j][0]
        if np.linalg.norm(X) < .2: X = np.array([0, 0, 1.]) - T[j] * T[j][2]
        X /= np.linalg.norm(X); Y = np.cross(T[j], X); a, b, n = Q[j, 3:6]; ring = []
        if twist: c, s_ = math.cos(twist * j / m), math.sin(twist * j / m); X, Y = X * c + Y * s_, Y * c - X * s_
        for i in range(seg):
            w = i / seg * TAU; cx, sy = math.cos(w), math.sin(w); e2 = 2. / n
            ring.append(bm.verts.new(P[j] + X * (abs(cx) ** e2 * np.sign(cx) * a * max(k, .03)) + Y * (abs(sy) ** e2 * np.sign(sy) * b * max(k, .03)) + T[j] * off * min(a, b) * .7))
        out.append(ring)
    for j in range(len(out) - 1):
        for i in range(seg): i2 = (i + 1) % seg; bm.faces.new((out[j][i], out[j][i2], out[j + 1][i2], out[j + 1][i]))
    if cap: bm.faces.new(reversed(out[0])); bm.faces.new(out[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update(); o = new_obj(name, bm); smooth(o); return o


def ring(name, c, axis, a, b, t, seg=40, flat=1.):
    """A rolled rim, as on the lip of a jar: a band of thickness t round an ellipse with half-axes a and b, standing across `axis`."""
    ell = lambda w: 1. / math.sqrt((math.cos(w) / a) ** 2 + (math.sin(w) / b) ** 2)
    o = lathe(name, [(1. + math.cos(i / 10 * TAU) * t / a, math.sin(i / 10 * TAU) * t * flat) for i in range(11)], seg, warp=lambda w, r, z, j, i: ((ell(w) + (r - 1.) * a), z))
    o.rotation_euler = Vector(axis).normalized().to_track_quat('Z', 'Y').to_euler(); o.location = c; apply_xf(o); return smooth(o) or o


def boolean(o, cutter, op='DIFFERENCE', solver='EXACT', keep=False):
    m = o.modifiers.new('b', 'BOOLEAN'); m.object = cutter; m.operation = op; m.solver = solver
    active(o); bpy.ops.object.modifier_apply(modifier=m.name)
    if not keep: bpy.data.objects.remove(cutter, do_unlink=True)
    return o


def tris(o):
    o.data.calc_loop_triangles(); return len(o.data.loop_triangles)


def displace_noise(o, amp, scale, seed=0, octaves=3, along_normal=True, mask=None):
    """Push vertices along their normals with fractal noise (secondary forms: slump, dents)."""
    me = o.data; off = Vector((seed * 13.7, seed * 5.1, seed * 9.3))
    for v in me.vertices:
        n = noise.fractal(v.co * scale + off, 1.0, 2.0, octaves, noise_basis='PERLIN_ORIGINAL')
        k = amp * n * (mask(v.co) if mask else 1)
        v.co += (v.normal if along_normal else Vector((0, 0, 1))) * k
    me.update(); return o


def cleanup(o, dist=1e-5):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=dist); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free(); return o


def triangulate(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o


# ------------------------------------------------------------------ preview rendering
# The harbour's light, shared by previews, lightmaps, the backdrop render and the game itself.
# Direction is toward the sun in Blender axes (x right, y away from the player, z up): mid-afternoon, over the player's left shoulder,
# so the island ahead is three quarters lit, shadows fall away to the right, and the water ahead is clear of glare.
LIGHT = dict(sun_dir=(-.68, -.24, .69), sun_strength=4.6, sun_color=(1., .94, .84), sky_strength=.060, sun_angle=1.2)   # early afternoon, as in the concept paintings: a high sun from the left and a little behind, so the far shore is lit and every round pot shows its form


def studio(ground=True, res=(960, 540), exposure=0., light=None, sky_visible=True):
    """Sun and sky as in the harbour. A white wall in full sun comes out near 0.6 linear at exposure 0."""
    sc = bpy.context.scene; L0 = dict(LIGHT, **(light or {}))
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree
    sky = nt.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'MULTIPLE_SCATTERING'
    d = Vector(L0['sun_dir']).normalized(); sky.sun_elevation = math.asin(d.z); sky.sun_rotation = math.atan2(d.x, d.y)
    sky.sun_disc = False
    bg = nt.nodes['Background']; nt.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = L0['sky_strength']
    L = bpy.data.lights.new('sun', 'SUN'); L.energy = L0['sun_strength']; L.angle = math.radians(L0['sun_angle']); L.color = L0['sun_color']
    lo = bpy.data.objects.new('sun', L); sc.collection.objects.link(lo)
    lo.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    if ground:
        bpy.ops.mesh.primitive_plane_add(size=60); g = bpy.context.object; g.name = 'ground'
        m = bpy.data.materials.new('ground'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (.30, .29, .27, 1); b.inputs['Roughness'].default_value = .6; g.data.materials.append(m)
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
    sc.view_settings.exposure = exposure
    return lo


def camera(loc, look, lens=50):
    sc = bpy.context.scene
    cd = bpy.data.cameras.new('cam'); cd.lens = lens; co = bpy.data.objects.new('cam', cd); sc.collection.objects.link(co)
    co.location = loc; co.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.camera = co; return co


def render(path, samples=None):
    sc = bpy.context.scene
    if samples: sc.cycles.samples = samples
    sc.render.filepath = path; t = time.time(); bpy.ops.render.render(write_still=True); print('rendered', path, round(time.time() - t, 1), 's'); sys.stdout.flush()


def frame(objs, az=35., el=18., lens=55, fill=.8):
    """Aim a camera at the bounding box of objs from an azimuth/elevation in degrees (az 0 = front, looking along +Y at the -Y face)."""
    bpy.context.view_layer.update()                 # parts were just moved to their pivots
    lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            for i in range(3): lo[i] = min(lo[i], w[i]); hi[i] = max(hi[i], w[i])
    c = (lo + hi) / 2; r = (hi - lo).length / 2
    fov = 2 * math.atan(36 / (2 * lens) * 9 / 16)
    d = r / math.sin(fov / 2) / fill * .62
    a, e = math.radians(az), math.radians(el)
    loc = c + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * d
    return camera(loc, c, lens)


def paint(o, name, fn):
    """Per-vertex float attribute from fn(position, normal). Materials read it with attr(name)."""
    me = o.data; at = me.attributes.get(name) or me.attributes.new(name, 'FLOAT', 'POINT')
    for v in me.vertices: at.data[v.index].value = fn(v.co, v.normal)
    return o


def slot(o, m):
    """Index of material m on o, adding it if needed."""
    for i, s in enumerate(o.material_slots):
        if s.material == m: return i
    o.data.materials.append(m); return len(o.material_slots) - 1


def assign(o, m, pred=None):
    """Give faces where pred(centre, normal, face) holds the material m."""
    k = slot(o, m)
    for p in o.data.polygons:
        if pred is None or pred(p.center, p.normal, p): p.material_index = k
    return o


def spin(o, a):
    """Rotate about Z by a and bake it into the mesh, so the object's own axes stay the game's axes."""
    o.data.transform(Matrix.Rotation(a, 4, 'Z')); o.data.update(); return o


def move(o, v):
    o.data.transform(Matrix.Translation(v)); o.data.update(); return o


def xf(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """Transform the mesh data itself."""
    m = Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1)); o.data.transform(m)
    if scale[0] * scale[1] * scale[2] < 0: o.data.flip_normals()
    o.data.update(); return o


def g2b(p):
    """Game model coordinates (x, y up, z toward the player) to Blender (x, y away, z up)."""
    return Vector((p[0], -p[2], p[1]))


def mesh_arrays(o, uv='atlas', world=False):
    """Triangles of o as unique (position, normal, uv) vertices in game axes."""
    me = o.data; me.calc_loop_triangles(); nl = len(me.loops)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    lv = np.empty(nl, np.int32); me.loops.foreach_get('vertex_index', lv)
    ln = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', ln); ln = ln.reshape(-1, 3)
    uvd = np.empty(nl * 2, np.float32); me.uv_layers[uv].data.foreach_get('uv', uvd); uvd = uvd.reshape(-1, 2)
    tri = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', tri)
    P = co[lv]; N = ln
    if world:
        M = np.array(o.matrix_world); P = P @ M[:3, :3].T + M[:3, 3]; N = N @ np.linalg.inv(M[:3, :3]); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
    P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); N = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)
    UV = np.stack([uvd[:, 0], 1 - uvd[:, 1]], 1)
    key = np.concatenate([np.round(P * 2e4), np.round(N * 127), np.round(UV * 65535)], 1)[tri]
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    src = tri[first]
    return P[src].astype(np.float32), N[src].astype(np.float32), UV[src].astype(np.float32), inv.reshape(-1).astype(np.uint32)


def export_kmesh(path, objs, uv='atlas', world=False, meta=None, merge=None):
    """Compact mesh file: JSON header, then float32 positions, int8 normals, uint16 uvs and indices for each mesh.
    merge: name under which all objs are written as one mesh (one draw call)."""
    parts = [(o.name, mesh_arrays(o, uv, world)) for o in objs]
    if merge:
        Ps, Ns, Us, Is = [], [], [], []; n = 0
        for _, (P, N, UV, I) in parts: Ps.append(P); Ns.append(N); Us.append(UV); Is.append(I + n); n += len(P)
        parts = [(merge, (np.concatenate(Ps), np.concatenate(Ns), np.concatenate(Us), np.concatenate(Is)))]
    return write_kmesh(path, parts, meta)


def write_kmesh(path, parts, meta=None):
    """parts: [(name, (positions, normals, uvs, indices))], already in game axes."""
    import json, struct
    head = {'meshes': [], 'meta': meta or {}}; blob = bytearray(); tv = tt = 0
    def put(a):
        while len(blob) % 4: blob.append(0)
        off = len(blob); blob.extend(a.tobytes()); return off
    for name, (P, N, UV, I) in parts:
        big = len(P) > 65535; P = np.asarray(P, np.float32)
        head['meshes'].append({'name': name, 'v': len(P), 'i': len(I), 'pos': put(P), 'nrm': put(np.clip(np.round(N * 127), -127, 127).astype(np.int8)),
                               'uv': put(np.clip(np.round(UV * 65535), 0, 65535).astype(np.uint16)), 'idx': put(I.astype(np.uint32) if big else I.astype(np.uint16)), 'i32': big,
                               'min': [round(float(x), 4) for x in P.min(0)], 'max': [round(float(x), 4) for x in P.max(0)]})
        tv += len(P); tt += len(I) // 3
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f: f.write(b'KMSH'); f.write(struct.pack('<I', len(h))); f.write(h); f.write(blob)
    print(f'  kmesh {os.path.basename(path)}: {len(parts)} meshes, {tv} verts, {tt} tris, {os.path.getsize(path) // 1024} KB'); return tt
