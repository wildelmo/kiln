"""Build the top of the tower for the last level: model, bake the surfaces, light them under the dusk, write the game files.
  bl/bin/python summit/build.py [--final] [--only top,wall5,rim5,floor5]     the real thing (minutes on a graphics card)
  bl/bin/python summit/build.py --clay [--v 123]                               shapes and brushwork only, from the player's eyes, in a minute"""
import sys, math, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..')); sys.path.insert(0, os.path.join(HERE, '..', 'harbour'))
from kit import *
from world import *
import dusk, dusksky, top

FINAL = '--final' in sys.argv; CLAY = '--clay' in sys.argv; OUT = SHIP
ONLY = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else None
VIEWS = {'1': ((0, 20, 2.2), 96.), '2': ((-14, 12, 3.), 96.), '3': ((-16, -12, 4.), 96.), '4': ((16, -10, 4.), 96.), '5': ((14, 12, 3.), 96.)}


def eye_views(pre, samples, tags, res=(1040, 960)):
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = res; sc.view_settings.exposure = math.log2(.86)
    for t in tags:
        look, fov = VIEWS[t]; co = camera(EYE, look, 10.8); co.data.sensor_fit = 'VERTICAL'; co.data.sensor_height = 24.; co.data.clip_end = 5000; render(f'{pre}{t}.png', samples)


sc = reset(32); sets = top.build(FINAL); todo = [S for S in sets if not ONLY or S.name in ONLY]
if CLAY:
    # no bakes: every ware gets its body colour with its brushwork laid on, breaks are clay, fires glow
    for m in list(bpy.data.materials):
        if not m.users: continue
        n = m.name; img = next((nd.image for nd in m.node_tree.nodes if nd.type == 'TEX_IMAGE' and nd.image and nd.image.name.endswith('_paint')), None) if m.node_tree else None
        nt = m.node_tree; nt.nodes.clear(); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(b.outputs[0], o.inputs[0]); col = (.80, .78, .72)
        if 'fire' in n or 'coal' in n: b.inputs['Emission Color'].default_value = (1., .28, .04, 1); b.inputs['Emission Strength'].default_value = 9.; col = (.1, .02, 0)
        elif 'break' in n or 'bed' in n or 'dark' in n: col = (.34, .29, .24) if 'dark' not in n else (.03, .025, .02)
        elif 'blue' in n: col = (.02, .04, .26)
        elif 'iron' in n: col = (.05, .045, .04)
        b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = .22 if col[0] > .5 or 'blue' in n else .7
        if img:
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'paint'; nt.links.new(uv.outputs[0], t.inputs[0])
            mx = nt.nodes.new('ShaderNodeMixRGB'); mx.inputs[1].default_value = (*col, 1); mx.inputs[2].default_value = (.02, .04, .26, 1); nt.links.new(t.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[0], b.inputs['Base Color'])
    for S in sets:
        for o in S.objs: triangulate(o)
    print('tris', {S.name: sum(tris(o) for o in S.objs) for S in sets}); sys.stdout.flush()
    dusksky.firmament(1024); sun_lamp(); sc.cycles.max_bounces = 3
    eye_views(TMP + '/top_clay_', 24, [v for v in (sys.argv[sys.argv.index('--v') + 1] if '--v' in sys.argv else '123')], (780, 720)); sys.exit(0)

for S in todo:
    if S.name != 'floor5': S.bake(OUT, sizes=dict(n=2048, m=2048) if FINAL and S.name != 'rim5' else None)
    else:
        for o in S.objs: triangulate(o)
dusksky.firmament(); sun_lamp(); sc.cycles.max_bounces = 4
ls = 1024 if FINAL else 512; sp = 128 if FINAL else 48
for S in todo:
    S.light(OUT, ls if S.name in ('top', 'wall5') else ls // 2, sp)
    if S.name != 'floor5': S.export(OUT)
eye_views(TMP + '/top_eye_', 64, '1234')
