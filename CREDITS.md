# Credits

Every piece of art, sound and music in `content/`, where it came from and
its license. Add a line whenever you import something.

Since M5 the game's art is drawn in code: each `art-scripts/<set>.mjs`
draws its PNGs pixel by pixel with `art-scripts/lib/pixelkit.mjs` (MIT,
from the flagstone-studio plugin's pixel-art skill) and they are imported
with `npx flagstone art`. No art pack is used, so the repository can stay
public.

| What | Files in `content/` | Source | License |
|------|---------------------|--------|---------|
| Item icons (42, the coin and a bundle) | `sprites/spr_items.png` | Original, drawn by `art-scripts/items.mjs` in this repository | MIT |
| Figures, player character and crates | `sprites/spr_figures.png`, `sprites/character.png`, `sprites/character_booth_1.png`, `sprites/character_booth_2.png`, `sprites/character_booth_3.png`, `sprites/character_booth_4.png`, `sprites/character_booth_5.png`, `sprites/character_booth_6.png`, `sprites/character_booth_7.png`, `sprites/character_booth_8.png`, `sprites/spr_crate_small.png`, `sprites/spr_crate_large.png` | Original, drawn by `art-scripts/figures.mjs` in this repository | MIT |
| Sounds, music and ambience | `sounds/amb_harbour.ogg`, `sounds/mus_hall.ogg`, `sounds/mus_quay.ogg`, `sounds/snd_call_bell.wav`, `sounds/snd_cheer.wav`, `sounds/snd_coin.wav`, `sounds/snd_crack.wav`, `sounds/snd_gasp.wav`, `sounds/snd_gavel.wav`, `sounds/snd_groan.wav`, `sounds/snd_inspect.wav`, `sounds/snd_note.wav`, `sounds/snd_step_out.wav`, `sounds/snd_strongbox.wav`, `sounds/snd_tick.wav`, `sounds/snd_tick_fast.wav` | Original, synthesised by `tools/make-audio.py` in this repository (sine partials, filtered noise and envelopes, fixed seeds; the loops encoded with ffmpeg's libvorbis) | MIT |
| Hall tiles | `tilesets/ts_hall.png` | Original, drawn by `art-scripts/hall.mjs` in this repository (pixelkit, from the flagstone-studio pixel-art skill) | MIT |
| Quay tiles | `tilesets/ts_quay.png` | Original, drawn by `art-scripts/quay.mjs` in this repository | MIT |

A pack you paid for usually lets you ship it in a game but not share its
files. If this repository holds such art, keep it private.
