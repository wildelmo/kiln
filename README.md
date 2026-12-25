# KILN

An arcade VR shooter for Meta Quest 3. Living glazed pots climb out of the harbour; break them before they break you.

Play: https://wildelmo.github.io/kiln/ (open it in the Quest browser and press **Enter VR**). It also runs on a desktop or phone screen.

## Controls

| | Headset | Mouse |
|---|---|---|
| Shoot | Trigger, gun hand | Left click |
| Pull a flying shard to your hand, release to throw | Grip, free hand | Hold right mouse or E |
| Reload | Grip on the gun hand, flick the gun upward, or run dry | R |
| Switch guns (from wave 4) | A or X | Q |
| Menu: resume, reset view, restart, floor height, gun hand, sound, exit | B or Y | Esc or P |
| Swap gun hand | Pull the other trigger on the title screen | |

One rule covers every enemy: **whatever glows is about to attack. Hit it first.**

## How it is built

No build step: plain JavaScript modules and three.js (vendored). Run any static file server in this folder.
Geometry, textures, sky, music and sounds are all generated in code when the page loads; there are no art or audio files.

- `src/shader.js` the glazed ceramic, sky and water shaders
- `src/geo.js` pottery tools: lathe, pulled tube, snapped shard
- `src/pots.js` the five creatures, and the fracture code that breaks each part into its own shards
- `src/world.js` the harbour
- `src/game.js` creature behaviour, waves, scoring
- `src/gear.js`, `src/fx.js`, `src/audio.js`, `src/main.js` guns and hands, effects, sound, input and VR

Tuning in the address bar: `?res=1.2` render scale, `?hz=72` refresh rate, `?fov=1` foveation (0 to 1).

Fonts and three.js keep their own licences in `vendor/`.
