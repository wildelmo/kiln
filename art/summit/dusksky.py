"""The last level's sky: the sun going down on the player's left, cloud towers catching its last light, the sea seventy metres below.
The sky behind the clouds is painted, not simulated: a physical sky at this hour is a clean pale blue, and the picture wants indigo
overhead, a violet haze and a band of fire where the sun went. The clouds are real volumes lit by that sky and by the low sun.
Writes the display cube sky5.ktx2 and a first light probe env5.kenv.
  bl/bin/python dusksky.py [--q 4] [--bare]      (--bare: no clouds, seconds on a CPU)"""
import sys, math, random, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..')); sys.path.insert(0, os.path.join(HERE, '..', 'harbour'))
import bpy, numpy as np
from kit import *
from world import *
import dusk
import sky as day                 # the harbour's cloud builders
import envmap
from nodes import G

SEA5 = -70.                       # the sea under the tower (game y)
SUN_EL = dusk.SKY['elev']         # where the painted sun stands


def sky_sun():
    s = sun_dir(); h = math.hypot(s.x, s.y); return np.array([s.x / h * math.cos(SUN_EL), s.y / h * math.cos(SUN_EL), math.sin(SUN_EL)])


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
    s = sun_dir(); k = g.ss(g.vm('DOT_PRODUCT', Q, (s.x / 60000., s.y / 60000., 0), out='Value'), -.7, .9)                       # 0 far from the sun, 1 over it
    b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = 1.
    nt.links.new(a.s, b.inputs['Alpha']); nt.links.new(g.mix(k, (.34, .13, .22, 1), (1.9, .62, .20, 1)).s, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.
    o.data.materials.append(m); o.visible_shadow = False; return o


def clouds(seed=11):
    """Cumulus in three ranks: a few close enough to tower over the terrace on either hand, a bank piled along the far horizon,
    and nothing but distance straight ahead, where the giant's head has to read against clean sky. The sun's own quarter stays clear."""
    R = random.Random(seed); out = []; saz = math.atan2(sun_dir().x, sun_dir().y); sep = lambda a, b: abs((a - b + math.pi) % math.tau - math.pi)
    def put(az, d, sz, i):
        sx = sz * R.uniform(1.9, 2.7); sy = sx * R.uniform(.6, .85)
        out.append(day.cumulus('cu%d' % i, (math.sin(az) * d, math.cos(az) * d, 1150 + R.uniform(-60, 60)), (sx, sy, sz), seed * 31 + i, 2 + int(sz / 600)))
    near = [(54, 4300, 1500), (-50, 5600, 1300), (122, 3600, 1650), (-162, 4800, 1400), (165, 6200, 1700), (88, 7600, 2100), (-28, 9000, 1500), (27, 8200, 1250)]
    for i, (az, d, sz) in enumerate(near): put(math.radians(az), d, sz, i)
    placed = [(math.sin(math.radians(a)) * d, math.cos(math.radians(a)) * d, s * 2.3) for a, d, s in near]; tries = 0
    while len(out) < 30 and tries < 4000:
        tries += 1; az = R.uniform(-math.pi, math.pi); d = R.uniform(10000, 24000); sz = R.uniform(1300, 2700) * (1 + d / 40000)
        if sep(az, saz) < .22 or (abs(az) < .30 and d < 17000): continue
        x, y = math.sin(az) * d, math.cos(az) * d
        if any(math.hypot(x - q[0], y - q[1]) < (sz * 2.3 + q[2]) * .55 for q in placed): continue
        placed.append((x, y, sz * 2.3)); put(az, d, sz, len(out))
    out.append(cirrus()); return out


def sea_plane():
    o = day.sea_plane(); o.location.z = SEA5; return o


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
    sc = reset(48); firmament(); sun_lamp(); sea_plane(); cl = [] if bare else clouds()
    print('clouds', len(cl), sum(tris(o) for o in cl)); sc.cycles.volume_bounces = 10; sc.cycles.max_bounces = 12; sc.cycles.transparent_max_bounces = 16
    pano(res=(4096 // q, 2048 // q)); render_exr(TMP + '/dusk_full.exr', 48 if q < 3 else 28)
    a = load_exr(TMP + '/dusk_full.exr'); print('zenith', a[4, 0, :3], 'ahead 20', a[int(a.shape[0] * (.5 - 20 / 180)), a.shape[1] // 2, :3], 'max', a[..., :3].max())
    envmap.write_kenv(SHIP + '/env5.kenv', envmap.prefilter(a, 128, 8, 6))                            # light, before the disc goes on
    a = sun_disc(a); save_png(TMP + '/dusk_pano.png', tonemap(a[::max(1, 2 // q), ::max(1, 2 // q), :3]))
    for name, az, el in (('ahead', 0, 18), ('left', -95, 12), ('right', 80, 12), ('back', 180, 12)): save_png(f'{TMP}/dusk_{name}.png', tonemap(view(a[..., :3], az, el)))
    write_sky(a, SHIP + '/sky5.ktx2', max(256, 2048 // q) if q > 1 else 2048)
