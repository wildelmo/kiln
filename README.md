# KILN

An arcade VR shooter for Meta Quest 3. Living glazed pots climb out of the harbour; break them before they break you.

Play: https://wildelmo.github.io/kiln/ (open it in the Quest browser and press **Enter VR**). It also runs on a desktop or phone screen.

## Levels

1. **The harbour**: five creatures and the red giant.
2. **The drying racks**: a lift carries you up between the shelves.
3. **The glaze works**: cranes dip pots into blue (armour), red (explodes) or green (fast).
4. **Inside the kiln**: broken pots leave an ember; shoot it before they re-form.
5. **The giant's terrace**: the statue wakes and picks you up.

## Controls

| | Headset | Mouse |
|---|---|---|
| Shoot | Trigger, gun hand | Left click |
| Throw the boomerang, once it has charged | Squeeze grip or trigger on the free hand, swing, let go. It comes back by itself | Right mouse or E |
| Dodge a violet wall | Duck under it, or step to the side it leaves open | S ducks, A and D step |
| Reload | Grip on the gun hand, flick the gun upward, or run dry | R |
| Next gun | A or X | Q |
| Menu: resume, reset view, restart, floor height, gun hand, sound, music, level, skill, exit | B or Y | Esc or P |
| Swap gun hand | Pull the other trigger on the title screen | |

Every round asks for something different: guard your three gold pots from teacup thieves, keep your eyes on the tall jars that only move when you look away, break nesting pots that split in two, shoot bombs back at the mortar that threw them, follow the ember in the shell game, and duck or side-step violet walls, which cannot be shot. Every boss throws those walls too, more of them as it weakens. If you fall, you start again at the round you fell in.

A chain of five lights the gun for seven seconds of **white heat**: double damage, fat shots, no reloading. Once a level a gold cup runs across the floor; break it for a present. One round in every level gets a random twist, and inside the kiln there is a gold cup to keep in the air. Bosses call for help at half health, and ease off a little each time one beats you.

The boomerang has to charge: landed shots, dodges, cracked attacks and returned bombs fill it.

For everything that bites: **whatever glows is about to attack. Hit it first.** Solid blue pots stop bullets until the boomerang, an explosion or a close blunderbuss blast cracks them. Red pots explode and take their neighbours along.

Kills drop floating jars. Shoot one, or catch it with the boomerang: kettle gun, jar cannon, triple shot, three boomerangs, shield, slow time, extra life. Twice a level you pick one of three upgrades that last the whole run.

## How it is built

No build step: plain JavaScript modules and three.js (vendored). Run any static file server in this folder.
Geometry, textures, sky and sound effects are generated in code when the page loads. The music is written in `tools/compose.py` and rendered from CC0 instrument recordings into `music/`.

- `src/shader.js` the glazed ceramic, sky and water shaders
- `src/geo.js` pottery tools: lathe, pulled tube, snapped shard
- `src/pots.js` the creatures, and the fracture code that breaks each part into its own shards
- `src/world.js` the harbour and the island, `src/places.js` the other levels, `src/look.js` light, sky and shadows per level
- `src/levels.js` waves and rules per level, `src/stage.js` the ground the current level stands on
- `src/game.js` creature behaviour, waves, scoring
- `src/bosses.js` the four bosses after the harbour, `src/more.js` thieves, watchers, nesting pots, bomb throwers and the shell game
- `src/bonus.js` boomerang, power-ups, upgrades
- `src/gear.js`, `src/fx.js`, `src/audio.js`, `src/main.js` guns and hands, effects, sound, input and VR

Tuning in the address bar: `?res=1.2` render scale, `?hz=72` refresh rate, `?fov=1` foveation (0 to 1).

Fonts and three.js keep their own licences in `vendor/`.
