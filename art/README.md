# Art pipeline

The harbour's art is modelled, glazed and lit offline with Blender, then shipped as baked files in `assets/h/`. Nothing here runs in the game.
The game picks the baked art up when the page has `data-art="2"` (the page at `next/`) or the address ends in `?art=2`.

## Tools

- Blender as a Python module: `python3.13 -m venv bl && bl/bin/pip install bpy numpy pillow pycairo` (Blender 5.3, Cycles on the CPU).
- KTX2 encoder: `npm install basis_universal` (the scripts call its `bin/basisu`).
- Every texture is procedural. No scans, photographs or downloaded models are used.

## What is where

| File | What it makes |
| --- | --- |
| `kit.py`, `nodes.py` | modelling helpers (lathe, tube, sherd, boolean), light rig, `.kmesh` writer, shader-node builder |
| `mats.py` | the ceramic material: body, glaze by absorption, poured second glaze with tears, crazing, underglaze painting, gold mends, soot, wear |
| `paint.py` | blue-and-white brushwork drawn as pigment density, then roughened the way a hand and a kiln leave it |
| `bake.py`, `scenery.py` | unwrap, bake colour, normal and material maps (and light maps for scenery), write KTX2 |
| `creature.py` | reads the game's rig so every new part keeps its name and pivot; breaches and teeth |
| `crab.py` … `giant.py` | one enemy each; `hands.py`, `gear.py` the gloves, guns, boomerang and prize jar |
| `harbour/near.py`, `mid.py` | the plate you stand on, mooring jars, ropes, stepping plates, the teapot wreck, arch and sherds |
| `harbour/far.py`, `band.py` | the far shore, modelled in full and photographed from the player's eyes into a panorama strip |
| `harbour/sky.py`, `env.py`, `water.py` | sky with volumetric cloud, the reflection probe, the sea's normal tile |
| `fair.py` | checks each new part's box against the old model's, so nothing got harder to hit |

## Rebuilding

```
bl/bin/python art/crab.py            # one creature: about five minutes; add --look for a quick preview without baking
bl/bin/python art/harbour/build.py   # near and middle scenery; add --final for full size
bl/bin/python art/harbour/band.py --q 1
bl/bin/python art/harbour/env.py
bl/bin/python art/harbour/sky.py --q 1
python3 art/fair.py
```

After a change of sun (`kit.LIGHT`, mirrored in `src/harbour.js`) rebuild scenery, band, probe and sky in that order. Creatures are lit at run time and need no rebake.

## Formats

- `<name>.kmesh`: magic `KMSH`, a JSON header, then float32 positions, int8 normals, uint16 texture coordinates and indices for each part.
- `<name>_c.ktx2` colour, with the skin mask in alpha. `<name>_n.ktx2` object-space normal, crack distance in alpha. `<name>_m.ktx2` occlusion, roughness, metal, heat.
- Scenery adds `<name>_l.ktx2`: bounced light in RGB and the sun's visibility in alpha.
- Axes: Blender (x, y, z) is the game's (x, z, −y). Creatures face −Y in Blender.
