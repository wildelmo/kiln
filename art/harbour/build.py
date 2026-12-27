"""Build the harbour's near scenery: model, bake the surfaces, light it, write the game files and a picture from the player's eyes.
  bl/bin/python build.py [--final] [--only floor,dock]"""
import sys, math; sys.path.insert(0, '/home/claude/kiln/art'); sys.path.insert(0, '/home/claude/kiln/art/harbour')
from kit import *
from world import *
import near, mid

FINAL = '--final' in sys.argv; OUT = '/home/claude/kiln/assets/h'
ONLY = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else None
sc = reset(32); sets = [*near.build(FINAL), mid.build(FINAL)]; todo = [S for S in sets if not ONLY or S.name in ONLY]
for S in todo:
    if S.name != 'bed': S.bake(OUT, sizes=dict(n=2048, m=2048) if FINAL else None)
    else:
        for o in S.objs: triangulate(o)
sky_world(); sun_lamp(); sc.cycles.max_bounces = 4
ls = 1024 if FINAL else 512; sp = 128 if FINAL else 48
for S in todo: S.light(OUT, ls if S.name != 'bed' else ls // 2, sp); S.export(OUT)
# what the player sees
sc.render.resolution_x, sc.render.resolution_y = 1280, 720; camera(EYE, (0, 20, .6), 17); sc.view_settings.exposure = math.log2(.86)
render(TMP + '/near_eye.png', 64)

