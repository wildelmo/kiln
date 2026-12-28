"""The hour of the last level: the sun almost down on the player's left, a little behind, so the giant ahead is raked from the side.
Importing this module switches the art scripts' light from the harbour's afternoon to it."""
import math
from kit import LIGHT

# toward the sun in Blender axes (x right, y away from the player, z up). Game: [-.945, .19, .27]
DUSK = dict(sun_dir=(-.945, -.27, .19), sun_strength=5.2, sun_color=(1., .50, .20), sky_strength=1., sun_angle=2.4)
# the painted sky has its sun nearly on the horizon: more of the day has drained out of it than out of the light
SKY = dict(elev=math.radians(2.2), air=1.3, aerosol=.5, ozone=6., disc_k=.5)
LIGHT.update(DUSK)
