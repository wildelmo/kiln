import sys, math; sys.path.insert(0, '/home/claude/kiln/art')
import bpy, numpy as np
from kit import *
def run(sky_s, sun_s, el):
    sc = reset(64)
    bpy.ops.mesh.primitive_plane_add(size=50); g = bpy.context.object
    m = bpy.data.materials.new('w'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0; g.data.materials.append(m)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree
    sky = nt.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'MULTIPLE_SCATTERING'; sky.sun_elevation = math.radians(el); sky.sun_disc = False
    nt.links.new(sky.outputs[0], nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value = sky_s
    if sun_s:
        L = bpy.data.lights.new('sun', 'SUN'); L.energy = sun_s; lo = bpy.data.objects.new('sun', L); sc.collection.objects.link(lo); lo.rotation_euler = (math.radians(90 - el), 0, 0)
    camera((0, 0, 3), (0, 0, 0), 50); sc.render.resolution_x = sc.render.resolution_y = 16; sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.filepath = '/home/claude/art/tmp/cal.exr'; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load('/home/claude/art/tmp/cal.exr'); a = np.array(im.pixels[:]).reshape(-1, 4).mean(0); return a[:3]
for el in (25, 40):
    print('EL', el, 'sky1', run(1, 0, el), 'sun1', run(0, 1, el))
