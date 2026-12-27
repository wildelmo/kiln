"""Lighting test: the whole harbour from the player's eyes under a few candidate suns, small and quick.
  bl/bin/python look.py A,B,C"""
import sys, math; sys.path.insert(0, '/home/claude/kiln/art'); sys.path.insert(0, '/home/claude/kiln/art/harbour')
from kit import *
from world import *
import near, far, sky, mid
CAND = {'A': dict(sun_dir=(-.80, -.48, .36), sun_strength=4.2, sun_color=(1, .84, .64)),          # low, over the left shoulder (current)
        'B': dict(sun_dir=(-.73, .13, .67), sun_strength=4.6, sun_color=(1, .93, .82)),           # high, from the left side, a touch in front
        'C': dict(sun_dir=(-.45, .645, .62), sun_strength=4.6, sun_color=(1, .93, .82)),          # high, front left: looking into the light
        'D': dict(sun_dir=(-.62, .50, .60), sun_strength=4.6, sun_color=(1, .93, .82))}
sc = reset(24); sets = [*near.build(False), mid.build(False)]
for S in sets: S.B.neutral()
far.build(); sky.build(); sky.sea_plane(); sc.cycles.volume_bounces = 4; sc.cycles.max_bounces = 6
sc.render.resolution_x, sc.render.resolution_y = 800, 450
for k in sys.argv[1].split(','):
    LIGHT.update(CAND[k])
    for o in [o for o in bpy.data.objects if o.name.startswith('sun')]: bpy.data.objects.remove(o, do_unlink=True)
    sky_world(); sun_lamp(); camera(EYE, (0, 30, 2.2), lens=17); render(TMP + '/look_%s.png' % k, 24)
