"""Shared set-up for the harbour's big pictures: the sun and sky, panoramic cameras, HDR image I/O.
Everything is in Blender axes with the game's origin: x right, y away from the player (game -z), z up. The player's eyes are at EYE."""
import os, sys, math, time
import bpy, numpy as np
from mathutils import Vector
from kit import LIGHT, TMP

EYE = (0., -3.4, 1.62)
SEA = -.62                      # water level


def sun_dir(): return Vector(LIGHT['sun_dir']).normalized()


def sky_world(strength=None, disc=False, clear=True, elev=None, air=.8, aerosol=.15, ozone=2.5, disc_k=.25):
    """elev: where the sky's own sun stands, if not where the lamp is (a sunset sky is painted with the sun lower than the light that models the scene).
    The defaults are a clear, dry day: deep blue overhead, only a thin pale band at the horizon."""
    sc = bpy.context.scene; w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; nt = w.node_tree
    sky = nt.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'MULTIPLE_SCATTERING'; d = sun_dir()
    sky.sun_elevation = math.asin(d.z) if elev is None else elev; sky.sun_rotation = math.atan2(d.x, d.y); sky.sun_disc = disc
    sky.air_density = air; sky.aerosol_density = aerosol; sky.ozone_density = ozone
    if disc: sky.sun_size = math.radians(1.2); sky.sun_intensity = disc_k
    bg = nt.nodes['Background']; nt.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = LIGHT['sky_strength'] if strength is None else strength
    return w, sky


def sun_lamp(strength=None):
    sc = bpy.context.scene; L = bpy.data.lights.new('sun', 'SUN'); L.energy = LIGHT['sun_strength'] if strength is None else strength
    L.angle = math.radians(LIGHT['sun_angle']); L.color = LIGHT['sun_color']; o = bpy.data.objects.new('sun', L); sc.collection.objects.link(o)
    o.rotation_euler = sun_dir().to_track_quat('Z', 'Y').to_euler(); return o


def pano(loc=EYE, res=(2048, 1024), lat=(-90., 90.), lon=(-180., 180.)):
    """Equirectangular camera. Image x runs with azimuth (0 = straight ahead, +right), y with elevation."""
    sc = bpy.context.scene; cd = bpy.data.cameras.new('pano'); cd.type = 'PANO'; cd.panorama_type = 'EQUIRECTANGULAR'
    cd.latitude_min, cd.latitude_max = math.radians(lat[0]), math.radians(lat[1]); cd.longitude_min, cd.longitude_max = math.radians(lon[0]), math.radians(lon[1])
    cd.clip_start = .05; cd.clip_end = 1e6
    o = bpy.data.objects.new('pano', cd); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (math.pi / 2, 0, 0)          # look along +Y, z up: longitude 0 is then straight ahead
    sc.camera = o; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100; return o


def render_exr(path, samples=64, passes=()):
    sc = bpy.context.scene; sc.cycles.samples = samples; s = sc.render.image_settings
    s.file_format = 'OPEN_EXR'; s.color_depth = '16'; s.color_mode = 'RGBA'; s.exr_codec = 'ZIP'
    sc.render.filepath = path; t = time.time(); bpy.ops.render.render(write_still=True); print('rendered', path, round(time.time() - t, 1), 's'); sys.stdout.flush()


def load_exr(path):
    im = bpy.data.images.load(path); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1].copy()       # row 0 = top


def tonemap(x, expo=.86):
    """The game's tone curve (src/shader.js): exposure, filmic fit, then sRGB."""
    x = np.maximum(x, 0) * expo; x = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1)
    return np.where(x < .0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-6), 1 / 2.4) - .055)


def save_png(path, a, alpha=None):
    from PIL import Image
    b = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    if alpha is not None: b = np.dstack([b, (np.clip(alpha, 0, 1) * 255 + .5).astype(np.uint8)])
    Image.fromarray(b).save(path)
