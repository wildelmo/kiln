"""The last level's sky: the sun going down on the player's left, cloud towers catching its last light, the sea seventy metres below.
The sky behind the clouds is painted, not simulated: a physical sky at this hour is a clean pale blue, and the picture wants indigo
overhead, a violet haze and a band of fire where the sun went. The clouds are real volumes lit by that sky and by the low sun.
Everything far away is in the same picture: the island world of the harbour seen from up here, and the taller towers of the archipelago.
Writes the display cube sky5.ktx2 and a first light probe env5.kenv.
  bl/bin/python dusksky.py [--q 4] [--bare] [--sky]      (--bare: no clouds; --sky: no land)"""
import sys, math, random, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..')); sys.path.insert(0, os.path.join(HERE, '..', 'harbour'))
import bpy, bmesh, numpy as np
from kit import *
from world import *
import dusk
import sky as day                 # the harbour's cloud builders
import far                        # the harbour's island world
import envmap
from nodes import G, V

S0 = (296., -142., 69.38)         # where the tower stands in the harbour's world (art/harbour/far.py), and its floor above that sea
SEA5 = world_sea = -.62 - S0[2]   # so the sea lies this far under the plate (game y): -70
SUN_EL = dusk.SKY['elev']         # where the painted sun stands


def sky_sun(el=SUN_EL):
    """Toward the painted sun (not the modelling light: see dusk.py)."""
    a = dusk.SKY['az']; return np.array([math.sin(a) * math.cos(el), math.cos(a) * math.cos(el), math.sin(el)])


def paint(D):
    """Radiance of the bare sky in directions D (Blender axes, unit vectors, any shape)."""
    s = sky_sun(); sh = s[:2] / np.hypot(*s[:2]); t = np.clip(D[..., 2], 0, 1)[..., None]
    toward = (.5 + .5 * (D[..., 0] * sh[0] + D[..., 1] * sh[1]) / np.maximum(np.hypot(D[..., 0], D[..., 1]), 1e-6))[..., None]
    gam = np.arccos(np.clip(D @ s, -1, 1))[..., None]; c = lambda *v: np.array(v, np.float32)
    Z = c(.022, .030, .130)                                                                           # indigo overhead
    cool = Z + c(.06, .04, .14) * np.exp(-t / .40) + c(.05, .03, .05) * np.exp(-t / .12)              # away from the sun: a violet haze thickening to the horizon
    cool = cool + c(.10, .03, .05) * np.exp(-((t - .15) / .07) ** 2) * (1 - toward) ** 2              # and the rose belt that stands opposite a sunset
    warm = Z + c(.12, .03, .07) * np.exp(-t / .45) + c(.85, .10, 0.) * np.exp(-t / .16) + c(.91, .20, -.165) * np.exp(-t / .05)   # toward it: magenta, rose, then gold on the horizon
    w = toward ** 2.2; C = cool * (1 - w) + warm * w
    C = C + c(5., 2., .45) * np.exp(-gam / .06) + c(1.2, .4, .12) * np.exp(-gam / .22)               # the glow round the sun
    return np.where(D[..., 2:3] < 0, C * np.exp(D[..., 2:3] * 6.), C).astype(np.float32)             # under the horizon it only fades: the sea covers it


def firmament(w=2048):
    """The painted sky as the world's light, in Blender's own equirectangular layout."""
    h = w // 2; th = ((np.arange(w) + .5) / w - .5) * math.tau; lat = ((np.arange(h) + .5) / h - .5) * math.pi; TH, LAT = np.meshgrid(th, lat)
    D = np.stack([np.cos(TH) * np.cos(LAT), -np.sin(TH) * np.cos(LAT), np.sin(LAT)], -1); a = np.concatenate([paint(D), np.ones((h, w, 1), np.float32)], -1)
    im = bpy.data.images.new('firmament', w, h, float_buffer=True, is_data=True); im.pixels.foreach_set(a.ravel()); im.pack()
    sc = bpy.context.scene; wd = bpy.data.worlds.new('dusk'); sc.world = wd; wd.use_nodes = True; nt = wd.node_tree
    e = nt.nodes.new('ShaderNodeTexEnvironment'); e.image = im; e.interpolation = 'Linear'; bg = nt.nodes['Background']; nt.links.new(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = LIGHT['sky_strength']
    return wd


def cirrus():
    """High ice cloud, combed into long streaks that run away ahead. Up there the sun has not set: fire toward it, ash rose away from it."""
    bpy.ops.mesh.primitive_plane_add(size=160000, location=(0, 0, 9500)); o = bpy.context.object; o.name = 'cirrus'
    m = bpy.data.materials.new('cirrus'); m.use_nodes = True; nt = m.node_tree; g = G(nt); b = nt.nodes['Principled BSDF']; Q = g.coord('Object')
    P = g.mapping(Q, scale=(1 / 9000., 1 / 50000., 1), rot=(0, 0, .35)); w = g.vm('ADD', P, g.vm('SCALE', g.noise(P, 1.2, 3, .6, out='Color'), scale=.55))
    a = g.ss(g.noise(w, 2.4, 6, .68), .50, .80) * g.ss(g.noise(g.vm('SCALE', Q, scale=1 / 30000.), 1., 2, .5), .40, .68) * .62
    s = sky_sun(0.); k = g.ss(g.vm('DOT_PRODUCT', Q, (s[0] / 60000., s[1] / 60000., 0), out='Value'), -.7, .9)                       # 0 far from the sun, 1 over it
    b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = 1.
    nt.links.new(a.s, b.inputs['Alpha']); nt.links.new(g.mix(k, (.34, .13, .22), (1.9, .62, .20)).s, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.
    o.data.materials.append(m); o.visible_shadow = False; return o


def clouds(seed=11):
    """Cumulus in three ranks: a few close enough to tower over the terrace on either hand, a bank piled along the far horizon,
    and nothing but distance straight ahead, where the giant's head has to read against clean sky. The sun's own quarter stays clear."""
    R = random.Random(seed); out = []; saz = dusk.SKY['az']; sep = lambda a, b: abs((a - b + math.pi) % math.tau - math.pi)
    def put(az, d, sz, i):
        sx = sz * R.uniform(1.9, 2.7); sy = sx * R.uniform(.6, .85)
        out.append(day.cumulus('cu%d' % i, (math.sin(az) * d, math.cos(az) * d, 1150 + R.uniform(-60, 60)), (sx, sy, sz), seed * 31 + i, 2 + int(sz / 600)))
    near = [(56, 4300, 1900), (-52, 5600, 1500), (122, 3600, 2000), (-162, 4800, 1700), (165, 6200, 2100), (88, 8200, 2900), (-30, 9500, 1900), (30, 9000, 1500), (-128, 7500, 2400)]
    for i, (az, d, sz) in enumerate(near): put(math.radians(az), d, sz, i)
    placed = [(math.sin(math.radians(a)) * d, math.cos(math.radians(a)) * d, s * 2.3) for a, d, s in near]; tries = 0
    while len(out) < 24 and tries < 4000:
        tries += 1; az = R.uniform(-math.pi, math.pi); d = R.uniform(11000, 26000); sz = R.uniform(1700, 3600) * (1 + d / 40000)
        if sep(az, saz) < .22 or (abs(az) < .30 and d < 17000): continue
        x, y = math.sin(az) * d, math.cos(az) * d
        if any(math.hypot(x - q[0], y - q[1]) < (sz * 2.3 + q[2]) * .55 for q in placed): continue
        placed.append((x, y, sz * 2.3)); put(az, d, sz, len(out))
    out.append(cirrus()); return out


def dusk_haze(m):
    """Air at this hour takes its colour from where you look: toward the sun it glows, away from it it is the violet of the sky's own shadow.
    Stands in for far.haze, so everything far.py builds fades into this sky and not into the harbour's afternoon."""
    nt = m.node_tree; g = G(nt); out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); src = out.inputs[0].links[0].from_socket
    d = V(g, g.n('ShaderNodeCameraData').outputs['View Distance']); f = 1 - g.m('POWER', math.exp(-.0009), d); sn = sky_sun(); h = math.hypot(sn[0], sn[1])
    k = (g.vm('DOT_PRODUCT', g.geo('Incoming'), (-sn[0] / h, -sn[1] / h, 0), out='Value') * .5 + .5).sat() ** 2.2
    em = g.n('ShaderNodeEmission'); nt.links.new(g.mix(k, (.13, .10, .30), (1.15, .24, .05)).s, em.inputs[0]); mx = g.n('ShaderNodeMixShader'); g.set(mx.inputs[0], f)
    nt.links.new(src, mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0]); return m


# towers of the archipelago that stand higher than this one: bearing from straight ahead (degrees, + right), distance, radius, height, shape
TOWERS = [(48, 520, 55, 265, 'jar'), (-72, 950, 95, 330, 'jar'), (-138, 700, 70, 240, 'cup'), (104, 1500, 150, 380, 'jar'), (168, 620, 80, 215, 'cup'), (22, 2400, 200, 420, 'jar'), (-93, 2600, 170, 300, 'jar')]


def kiln(i, x, y, z, s, R):
    """A bottle kiln on a tower's crown: fire at its mouth, its smoke leaning the way the wind goes."""
    prof = [(8.6, 0), (9.2, 4), (9.0, 12), (7.6, 19), (5.0, 25), (3.5, 29), (3.3, 35), (3.9, 37.5), (3.6, 38.2), (2.9, 37.6), (2.8, 30)]
    b = lathe('kiln%d' % i, [(r * s, h * s) for r, h in prof], 40, smooth_n=40); b.data.materials.append(far.porcelain('kiln%d' % i, None, s=6. * s)); far.vp(b, 'streak', lambda p, n: .5); far.vp(b, 'moss', lambda p, n: 0.)
    far.vp(b, 'pour', lambda p, n: (p.z - 20 * s) / (8 * s)); b.location = (x, y, z)
    bpy.ops.mesh.primitive_circle_add(vertices=24, radius=2.9 * s, fill_type='NGON', location=(x, y, z + 36.5 * s)); bpy.context.object.data.materials.append(far.lava_mat('mouth%d' % i, 5.))
    for k in range(12):
        c = blob('smoke', (2.6 + k * 2.4) * s, 3, .45, .16 / s, i * 20 + k, loc=(x + (k * k * .75 + R.uniform(-2, 2)) * s, y + k * 4 * s, z + (40 + k * 7.5 - k * k * .16) * s), scale=(1.5, 1.3, .9))
        c.data.materials.append(far.vol('ksmoke%d_%d' % (i, k), (.50, .46, .43), .034 / (1 + k * .5) / s, .09 / s))


def world(seed=5):
    """All the land in sight: the harbour's island with its kiln mountain and lava fall, seen now from above and to one side, and the taller
    towers of the archipelago, each with a town and a kiln on its crown. Built in the harbour's coordinates, then moved so that the plate
    of this level is the origin."""
    far.haze = dusk_haze; before = set(bpy.data.objects); far.build(); R = random.Random(seed); tops = []; vs = []
    for i, (az, d, r, h, kind) in enumerate(TOWERS):
        x, y = S0[0] + math.sin(math.radians(az)) * d, S0[1] + math.cos(math.radians(az)) * d; o, tz, tr = far.vessel('tw%d' % i, x, y, -8, r, h, seed=40 + i, kind=kind, seg=72, gold=i == 0); vs.append(o)
        s = tr / 30.; tops.append((x, y, tz, tr, [(x, y, 9.6 * s)])); kiln(i, x, y, tz, s, R)
    print('towers', len(vs), 'town', far.town(R, tops)); foam = far.plain('foam5', (.9, .93, .93), .9, .05)
    for o in vs:
        bpy.ops.mesh.primitive_torus_add(major_radius=o['rsea'] + 1., minor_radius=1.6, major_segments=96, minor_segments=6, location=(o.location.x, o.location.y, -.54)); bpy.context.object.scale = (1, 1, .3); bpy.context.object.data.materials.append(foam)
    # lamps: on every tower's crown, and on the four terraces of the kiln mountain
    lanterns(R, [(x, y, tz, tr, int(40 + tr * 1.2)) for x, y, tz, tr, _ in tops], 1.4); lanterns(R, [(34, 128, 16.6, 52, 70), (40, 134, 32., 40, 50), (44, 138, 44., 28, 32), (42, 140, 50.5, 17, 14)], .7)
    for o in set(bpy.data.objects) - before:
        if o.parent is None: o.location = (o.location.x - S0[0], o.location.y - S0[1], o.location.z - S0[2])


def lanterns(R, spots, k=1.):
    """Lamps lit in the towns as the light goes: spots = [(x, y, z, radius of the terrace, how many)]. They are what tells the eye how big the towers are."""
    bm = bmesh.new()
    for x, y, z, r, n in spots:
        for i in range(n):
            a = R.uniform(0, math.tau); q = r * (1.02 if R.random() < .35 else math.sqrt(R.uniform(.05, 1.))); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=R.uniform(.45, .8) * k, matrix=Matrix.Translation((x + math.sin(a) * q, y + math.cos(a) * q, z + R.uniform(1.5, 7.))))
    o = new_obj('lanterns', bm); m = bpy.data.materials.new('lantern'); m.use_nodes = True; e = m.node_tree.nodes['Principled BSDF']
    e.inputs['Base Color'].default_value = (0, 0, 0, 1); e.inputs['Emission Color'].default_value = (1., .50, .14, 1); e.inputs['Emission Strength'].default_value = 30.; o.data.materials.append(m)
    for kk in ('visible_diffuse', 'visible_glossy', 'visible_shadow'): setattr(o, kk, False)
    return o


def sea_plane():
    """The open sea from a height. Smooth, it mirrored every cloud and tower and turned the archipelago into china on a table: a long
    swell with a chop on it breaks the reflections into a sheen and leaves the sun a road of glitter."""
    bpy.ops.mesh.primitive_plane_add(size=120000, location=(0, 0, SEA5)); o = bpy.context.object; o.name = 'sea'
    m = bpy.data.materials.new('sea5'); m.use_nodes = True; nt = m.node_tree; g = G(nt); b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (.006, .014, .040, 1); b.inputs['Roughness'].default_value = .27; b.inputs['IOR'].default_value = 1.33
    P = g.coord('Object'); h = g.noise(g.mapping(P, scale=(.012, .020, 1)), 1., 4, .6) + g.noise(P, .16, 4, .62) * .25 + g.noise(P, .9, 3, .6) * .04
    nt.links.new(g.bump(h, .8, 4.).s, b.inputs['Normal']); o.data.materials.append(m); return o


def pano_dirs(w, h):
    az = ((np.arange(w) + .5) / w - .5) * math.tau; el = (.5 - (np.arange(h) + .5) / h) * math.pi; AZ, EL = np.meshgrid(az, el)
    return np.stack([np.sin(AZ) * np.cos(EL), np.cos(AZ) * np.cos(EL), np.sin(EL)], -1)


def sun_disc(a):
    """The disc itself, laid on the finished picture (as a light it would only make noise): white-gold, flattened a little by the air."""
    D = pano_dirs(a.shape[1], a.shape[0]); s = sky_sun(); d = D - s; r = np.sqrt(d[..., 0] ** 2 + d[..., 1] ** 2 + (d[..., 2] * 1.18) ** 2)
    k = np.clip((.0125 - r) / .003, 0, 1)[..., None] * (D[..., 2:3] > .001); a[..., :3] += k * np.array([46., 22., 5.], np.float32); return a


def view(p, az, el, fov=96., w=520, h=480):
    """What a headset eye turned to (az, el) degrees sees of the panorama."""
    t = math.tan(math.radians(fov) / 2); x = ((np.arange(w) + .5) / w * 2 - 1) * t * w / h; y = (1 - (np.arange(h) + .5) / h * 2) * t; X, Y = np.meshgrid(x, y)
    a, e = math.radians(az), math.radians(el); f = np.array([math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e)]); r = np.array([math.cos(a), 0, math.sin(a)]); u = np.cross(r, f)
    d = X[..., None] * r + Y[..., None] * u + f; d /= np.linalg.norm(d, axis=-1, keepdims=True); return envmap.sample_pano(p, d)


def write_sky(p, out, n):
    import bake
    faces = envmap.pano_to_cube(p[..., :3], n, 2); ps = []
    for f, name in enumerate(envmap.FACES): q = f'{TMP}/sky_{name}.png'; save_png(q, tonemap(faces[f])); ps.append(q)
    envmap.write_cube_ktx(bake.BASISU, ps, out)


if __name__ == '__main__':
    q = int(sys.argv[sys.argv.index('--q') + 1]) if '--q' in sys.argv else 4; bare = '--bare' in sys.argv
    sc = reset(48); firmament(); L = sun_lamp(3.2); L.data.color = (1., .42, .20); L.rotation_euler = Vector(sky_sun(dusk.SKY['cloud_elev'])).to_track_quat('Z', 'Y').to_euler()   # the clouds' light: from the painted sun, redder and weaker than the terrace's (lit any brighter, cloud comes out cream, not rose)
    sea_plane(); cl = [] if bare else clouds()
    if '--sky' not in sys.argv: world()
    print('clouds', len(cl), sum(tris(o) for o in cl)); sc.cycles.volume_bounces = 10; sc.cycles.max_bounces = 12; sc.cycles.transparent_max_bounces = 16
    pano(res=(4096 // q, 2048 // q)); render_exr(TMP + '/dusk_full.exr', 48 if q < 3 else 28)
    a = load_exr(TMP + '/dusk_full.exr'); print('zenith', a[4, 0, :3], 'ahead 20', a[int(a.shape[0] * (.5 - 20 / 180)), a.shape[1] // 2, :3], 'max', a[..., :3].max())
    envmap.write_kenv(SHIP + '/env5.kenv', envmap.prefilter(a, 128, 8, 6))                            # light, before the disc goes on
    a = sun_disc(a); save_png(TMP + '/dusk_pano.png', tonemap(a[::max(1, 2 // q), ::max(1, 2 // q), :3]))
    for name, az, el in (('ahead', 0, 18), ('left', -95, 12), ('right', 80, 12), ('back', 180, 12)): save_png(f'{TMP}/dusk_{name}.png', tonemap(view(a[..., :3], az, el)))
    write_sky(a, SHIP + '/sky5.ktx2', max(256, 2048 // q) if q > 1 else 2048)
