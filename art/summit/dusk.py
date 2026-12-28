"""The hour of the last level: the sun almost down on the player's left. Importing this module switches the art scripts' light from
the harbour's afternoon to it.

Two suns, on purpose. The one painted in the sky stands a little behind the player's left shoulder, nearly on the horizon. The light that
models the terrace and the giant comes from further behind and a little higher, so that what faces the player is lit and not merely
grazed: with the true sun the giant ahead was a flat shape in the sky's own light. Sixteen degrees apart, they read as one."""
import math
from kit import LIGHT

# the modelling light, toward the sun in Blender axes (x right, y away from the player, z up). Game: [-.826, .225, .516]
DUSK = dict(sun_dir=(-.826, -.516, .225), sun_strength=7.4, sun_color=(1., .47, .17), sky_strength=1., sun_angle=2.4)
# the painted sun: its bearing from straight ahead (+ right), its height, and the height its light strikes the clouds from
SKY = dict(az=math.radians(-105.9), elev=math.radians(2.2), cloud_elev=math.radians(9.))
LIGHT.update(DUSK)
