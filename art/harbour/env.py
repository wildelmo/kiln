"""The light the creatures stand in: the whole harbour (plate, posts, far shore, clouds, sea) seen from the middle of the plate,
blurred once for each roughness and written as a small HDR cube.
  bl/bin/python env.py"""
import sys, math; sys.path.insert(0, '/home/claude/kiln/art'); sys.path.insert(0, '/home/claude/kiln/art/harbour')
from kit import *
from world import *
import near, far, sky, envmap

import mid
sc = reset(32); sets = [*near.build(False), mid.build(False)]
for S in sets: S.B.neutral()
far.build(); sky_world(); sun_lamp(); sky.build(); sky.sea_plane()
sc.cycles.volume_bounces = 6; sc.cycles.max_bounces = 8
pano(loc=(0, 0, 1.3), res=(768, 384)); render_exr(TMP + '/env.exr', 48); e = load_exr(TMP + '/env.exr')
envmap.write_kenv('/home/claude/kiln/assets/h/env.kenv', envmap.prefilter(e, 128, 8, 6)); save_png(TMP + '/env.png', tonemap(e[..., :3]))
