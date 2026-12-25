# Crate Night: art and audio

The engine takes art as PNG sheets, imported with
`npx flagstone art inspect|tileset|sprite`. Packs as bought go in
`art-source/` (git-ignored); every source and license is listed in
`CREDITS.md`; a repository with paid art stays private. Placeholder art
ships with the scaffold, so milestones M1 to M4 never wait on art: the
final swap is M5.

## Style

- **Look:** a warm, lamplit harbour at night. Inside the hall: honey and
  amber light on dark brick, scuffed oak floors, brass rails, crates in
  pale pine with bold black stencils. Outside on the quay: deep blue
  night, wet cobbles, yellow lamp pools, black water. Accent colours are
  the six port stencils (Northfold slate blue, Saffra saffron orange,
  Kettlemouth iron grey, Lisle rose, Gullrock sea green, Unmarked
  scratched black) and gold for jackpots.
- **Tile size and scale:** 32 x 32, integer zoom 2 by default.
- **Character style:** chunky top-down pixel figures with big heads and
  readable silhouettes (Vole's top hat, Penhallow's apron and loupe,
  Harrow's long coat and tricorn, Oyelaran's shawl and lorgnette,
  Minnow's oversized cap). Player characters share one base, recoloured
  by booth during a match.
- **UI feel:** auction-house paper: cream cards with black serif
  headings and stamped-ink numbers for prices; the clock board is a
  brass frame with a large numeral display; profit in green, loss in
  red, jackpot in gold.

## Sourcing plan

- **Default (keeps the repository public):** CC0 or CC-BY packs only.
  Look for a CC0 top-down 32 px "interior / warehouse / tavern" tileset
  (Kenney's CC0 roguelike and RPG packs are a fallback at 16 px scaled
  to 32), a CC0 or CC-BY harbour or town exterior set, and a CC0 icon
  pack of everyday objects (goods, tools, food) for item icons.
- **Acceptable licenses:** CC0, CC-BY 3.0/4.0 (credit in CREDITS.md and
  the game's credits panel), OGA-BY. Not acceptable: CC-BY-SA or GPL
  art (their share-alike terms would follow the game), NC (no
  commercial use), and anything without a stated license.
- **Paid option:** a commercial 32 px top-down interior and town pack
  is worth it only if the free route looks thin; it makes the
  repository private.
- **Commissioned or hand-made:** the 9 figures and the two crates are
  the game's identity and few in number; draw them (or commission them)
  if no pack fits. Stencil labels are text drawn by the client, not art.
- **When:** placeholders until M5. M5 (#47) chose art drawn in code:
  the download sites are not reachable from where the game is built, and
  the flagstone-studio plugin's pixel-art skill gives a repeatable way
  to draw everything (`art-scripts/`). Sounds are synthesised the same
  way (`tools/make-audio.py`). No pack is used; the repository stays
  public.

## Asset list

| Asset | Kind (tileset / sprite / icon / effect) | Frames or tiles | Used by | Milestone | Placeholder ok until |
|-------|-----------------------------------------|-----------------|---------|-----------|----------------------|
| `crate-night:ts_hall` | tileset | about 30: floor (3 variants), brick wall (8 edge pieces), stage floor and edge, rail, booth pad (lit and unlit), booth back, booth wall, plinth, counter, table, pawn and collector tiles, signing pad, door | Hall | M1 | M5 |
| `crate-night:ts_quay` | tileset | about 30: cobbles (3), brick front (6), doors, water (4 edges), bollard, crate stacks, rope coil, bench, lamp post, signing pad, notice board | Quay | M3 | M5 |
| `crate-night:spr_crate_small` | sprite | idle 1, crack 4 | Plinths, lot stand | M1 | M5 |
| `crate-night:spr_crate_large` | sprite | idle 1, crack 4 | Plinths, lot stand | M1 | M5 |
| `crate-night:spr_figures` | sprite sheet | 9 figures x idle 2 frames | Figures and regulars | M1 | M5 |
| `crate-night:character` | sprite | walking base, 4 directions x 3 frames, blue jacket | Players on the quay | M1 | M5 |
| `crate-night:character_booth_1` to `_8` | sprite | the same base with the jacket and cap recoloured: 1 red, 2 orange, 3 yellow, 4 green, 5 teal, 6 blue, 7 violet, 8 pink | Seated players, by booth | M5 | #125 |
| `crate-night:spr_items` | icons | 42 icons, 32 x 32 | Bag, lot board, hint card (Open Lid), collector's panel | M1 | M5 |
| Booth colour markers | effect (UI) | 8 colours | Pads, standings | M1 | never needs art |
| Clock board, lot board, standings, hint card, bid panel, collector's panel, note reader, Logbook | UI (CSS) | n/a | Client panels | M1-M5 | M5 |
| Note paper background | UI image | 1 | Note reader, Logbook | M4 | M5 |

## Lighting, particles and weather

- **Lighting and weather:** off. The hall is always evening and lit by
  the tiles' own colours; the quay's night look is in its tiles.
- **Particles** (particles module; the ids are in `docs/content.md`):
  - `p_splinters`: about 16 pale-brown chips, speed 2 tiles/s, gravity
    down, life 600 ms.
  - `p_jackpot`: about 30 gold motes, additive blend, soft, rising,
    life 1,200 ms.
  - `p_dud`: about 10 grey soft puffs, slow, life 1,000 ms.
  - `p_pad_glow`: steady warm soft glow, rate 6, small, on seats in a
    lot.
  - `p_inspect`: a ring of 8 pale motes over a crate, burst.
  - `p_dust`: steady slow motes over the dock floor, very low alpha.
  - `p_lamp`: steady flicker motes on quay lamps (M5).
- Keep everything well under the default 2,000 particles a frame: a
  busy Reveal is under 100.

## Audio

| Sound / music | Use | Map or event | Milestone |
|---------------|-----|--------------|-----------|
| `snd_call_bell` | A hand bell: a lot is called | Hall, Call start | M2 |
| `snd_tick` | Wooden clack per clock step | Hall, each step | M2 |
| `snd_tick_fast` | Higher clack for Fast Clock | Hall, each step in that twist | M2 |
| `snd_step_out` | Board creak | Hall, a seat steps off its pad | M2 |
| `snd_gavel` | Gavel strike | Hall, knock-down | M2 |
| `snd_crack` | Splintering crate | Hall, Reveal | M2 |
| `snd_cheer` | Crowd cheer | Hall, jackpot band | M2 |
| `snd_groan` | Crowd groan | Hall, loss band | M2 |
| `snd_gasp` | Crowd gasp | Hall, disaster band and passed-in | M2 |
| `snd_coin` | Coins on a counter | Hall, pawnbroker or collector sale | M2 |
| `snd_inspect` | Muffled rattle, to the inspector only | Hall, inspect done | M2 |
| `snd_note` | Paper unfolding | Note reader opens | M4 |
| `snd_strongbox` | Lock click and spring | Strongbox used | M4 |
| `mus_hall` | Jaunty, mid-tempo loop with piano and brass, about 90 s | Hall map music | M5 |
| `mus_quay` | Calm accordion-like loop, about 60 s | Quay map music | M5 |
| `amb_harbour` | Gulls, lapping water, rope creak, ambient channel | Quay | M5 |

Since M5 every sound, both music loops and the harbour ambience are
synthesised by `tools/make-audio.py` (fixed seeds; effects as WAV, the
loops as Ogg Vorbis whose end runs into their start). The hall and quay
maps loop their music through the map property `music`; the auction
module's browser part loops `amb_harbour` on the ambient channel while
the player is on the quay. Every file is listed in `CREDITS.md`, and a
test checks it.
