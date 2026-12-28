# Where these sounds come from

Every file in this folder is built by `tools/sfx.py` from recordings that their makers released into the
public domain (CC0 1.0). Nothing here needs credit by law; this page gives it anyway, and says what is what.

| What | Source | Licence |
| --- | --- | --- |
| Gunshots and gun handling (the body, crack and echo of every gun; reloads; the dry click) | Free Firearm Sound Library, recorded by Ben Jaszczak and team: https://github.com/buddingmonkey/FreeFirearmsSFXLibrary | CC0 1.0 |
| Impacts, breakage, low explosions, metal | Kenney "Impact Sounds", "Sci-Fi Sounds" and "RPG Audio": https://kenney.nl | CC0 1.0 |

Guns used: Colt 1911 and Smith & Wesson 642 (pistol), Charles Daly, Winchester Model 12 and Benelli Nova
12-gauge shotguns (blunderbuss, jar cannon), Carl Gustav M45 (kettle), Mosin Nagant (explosions, draw).

## What the files are

- `pistol_N`, `buster_N`, `kettle_N`, `jar_N`: one take of a shot, as heard by the one holding the gun.
- `<gun>_open_N`: what comes back to that shot outdoors (the tail of the shot and the slap off the far shore).
- `<gun>_hall_N`: what comes back indoors (the room). The game plays one of the two after each shot and
  cuts it short when the next shot fires.
- `hit`, `clang`: a shot landing on fired clay, and glancing off armour glaze.
- `small`, `medium`, `large`, `tick`: pots breaking, by size, and one sherd landing.
- `boom`, `slam`: an explosion, and something very heavy hitting the ground.
- `reload_0` pistol, `reload_1` blunderbuss, `swap_0` drawing a gun, `dry_0` empty.

## Rebuilding

    git clone --filter=blob:none https://github.com/buddingmonkey/FreeFirearmsSFXLibrary guns
    git clone --filter=blob:none --sparse https://github.com/kapishdima/soundcn kenney   # then check out assets/kenney_*
    python3 -I tools/sfx.py guns kenney/assets sfx [name ...]

Needs Python with numpy, scipy and soundfile, and ffmpeg. With no names it rebuilds everything; each line it
prints is one file: length, peak, loudness, loudness through a small speaker, and energy by band.
