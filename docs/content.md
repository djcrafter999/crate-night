# Crate Night: content list

Every piece of content the game ships, with its id. Ids are
`crate-night:<name>`. The milestone column says which milestone adds
the row. Rule numbers (R1 to R41) are from `docs/design.md`. Content
types that start with `crate-night:` and are not engine types belong to
the game-local modules `auction` and `logbook`; the ones marked
**hidden** are declared `serverOnlyContent` and never reach a browser.

## Maps

| Id | Name | Size (tiles) | Floors | Contents | Milestone |
|----|------|--------------|--------|----------|-----------|
| `crate-night:hall` | The Customs Hall | 44 x 32 | 1 | See "Hall layout" below. Music `crate-night:mus_hall`. No persistence. Instance policy `shared` in M1-M2, `perMatch` from M3. | M1 (layout), M3 (policy and door) |
| `crate-night:quay` | Gullet Quay | 40 x 24 | 1 | See "Quay layout" below. Music `crate-night:mus_quay`, ambient `crate-night:amb_harbour`. Instance policy `shared`. Start map of the game from M3. | M3 |

### Hall layout

Coordinates are x across from the west wall, y down from the north
wall, both from 0. A brick wall runs round the edge.

| Area | Where | What |
|------|-------|------|
| Stage | x 14-29, y 2-6 | Raised stage floor. Vole's lectern at (18, 7) with `crate-night:fig_vole`; Harrow's gallery at (23, 6) with `crate-night:fig_harrow` (from M2); the lot stand at (21, 7), where the current lot's crate entity sits during Call, Clock and Reveal. All three are near the rail and the middle, so that they are in view from every booth in a window 1366 x 768. Walls at x 13 and 30 (y 1-7) and the rail close it off from the floor. |
| Rail | x 13-30, y 8 | Rail tiles: block walking, not sight. |
| Booths | x 14, 16, 18, 20, 22, 24, 26, 28; y 9-10 | Booth n (1 to 8, west to east): pad at (x, 9) tagged `pad` with booth number n; back tile at (x, 10) tagged `booth_back`. Walls at the odd x from 13 to 29 on y 9-10, and a back wall on y 11 from x 13 to 29. Booths are reachable only by the auction module's transfer (R14). |
| Booth exits | (x, 16) for each booth's x | Hall floor tile where a seat lands when leaving its booth, with the plinths in view and clear of the corner boards. |
| Dock floor | x 5-38, y 13-29 | Open floor. Four plinths (block walking) at (12, 18), (18, 18), (25, 18), (31, 18), numbered 1-4 for the round's lots, and the Last Lot stand, a fifth plinth at (21, 18) (`last_lot_stand`, M2), where the Quiet Crate stands for its Preview. Steady dust emitters over the floor. |
| Pawn counter | Counter x 40, y 16-20; keeper at (41, 18) | Counter tiles block walking; `crate-night:fig_penhallow` behind, in a nook walled at y 15 and 21 (x 40-42). Five trigger tiles at x 39, y 16-20, tagged `pawn`. |
| Collector's table | Table x 3, y 16-20; keeper at (2, 18) | Table tiles block walking; `crate-night:fig_oyelaran`, in a nook walled at y 15 and 21 (x 1-3). Five trigger tiles at x 4, y 16-20, tagged `collector` (do nothing before M4). |
| Gathering spot | (x, 20) for odd booths and (x, 21) for even ones, at each booth's x | Where seats appear in their hall copy at match start, each in the column of its own booth, so no two names overlap, with the plinths in view. (M1 and M2 also had a signing table at x 18-25, y 27; it moved to the quay in M3.) |
| Door | (21-22, 31) | Closed (blocks, tag `door_closed`) through a match; the auction module opens it at Closing (tag `door`), and a seat stepping on it goes back to the quay beside its table (R6). |

### Quay layout

| Area | Where | What |
|------|-------|------|
| Customs House front | x 0-39, y 0-2 | Brick front with the doors at (19-20, 1) (decorative; the hall is reached by signing). Lamps every 6 tiles. |
| Spawn | (20, 9) | Start position: between the two tables, with Minnow and the notice board in view. |
| Signing table A | Pads x 8-15, y 8 | Eight pads tagged `sign`, table A. |
| Signing table B | Pads x 24-31, y 8 | Eight pads tagged `sign`, table B. |
| Notice board | (20, 4), blocks walking | Clicking it opens the rules card and (M5) the Logbook panel with best nights. `crate-night:fig_minnow` stands at (18, 5). |
| Quayside | y 10-19 | Bollards, stacked crates, coils of rope as decoration; benches. |
| Water | y 20-23 | Blocks walking. |

## NPCs and monsters

The npc module is off: there are no monsters and no NPC behaviours.
People in the hall are **figures**, a placed entity type of the
`auction` module (a sprite, a name over the head, and a line set). They
do not walk; regulars move only between their booth's two tiles, in one
step.

| Id | Name | Faction | Behaviour | Stats sketch | Loot | Where | Milestone |
|----|------|---------|-----------|--------------|------|-------|-----------|
| `crate-night:fig_vole` | Augustin Vole | House | Stands at the lectern; speaks on match cues; click gives a tip from `crate-night:lines_vole_tips` | None (no stats module) | None | Hall, lectern | M1 |
| `crate-night:fig_penhallow` | Gus Penhallow | House | Stands at the counter; lines from `crate-night:lines_penhallow` | None | None | Hall, pawn counter | M1 |
| `crate-night:fig_harrow` | Inspector Corwin Harrow | House | Gallery; line at each Last Lot Preview from `crate-night:lines_harrow`; removed after the ending beat (R41) | None | None | Hall, gallery | M2 |
| `crate-night:fig_oyelaran` | Madame Ines Oyelaran | House | Collector's table; lines from `crate-night:lines_oyelaran` | None | None | Hall, collector's table | M4 |
| `crate-night:fig_minnow` | Minnow | None | Cycles the five rules tips from `crate-night:lines_minnow` on click | None | None | Quay, by the notice board | M3 |
| `crate-night:reg_pell` | Old Pell | Regular | Regular, strategy Steady (see Regulars) | 300 coin | None | A booth when seated | M3 |
| `crate-night:reg_rook` | Nan Rook | Regular | Regular, strategy Nose | 300 coin | None | A booth when seated | M3 |
| `crate-night:reg_sal` | Lucky Sal | Regular | Regular, strategy Gambler | 300 coin | None | A booth when seated | M3 |
| `crate-night:reg_tobias` | Brother Tobias | Regular | Regular, strategy Miser | 300 coin | None | A booth when seated | M3 |

## Items

All cargo items carry the tag `cargo` (what the pawnbroker buys), one
smell tag (`smell_rot`, `smell_fish`, `smell_spice`, `smell_perfume`,
`smell_tar` or `smell_none`) and, if in a set, a set tag. Weights are
the inventory module's `weight` field, in whole kilograms. Stackable
items stack to 10. No item has an equipment slot. Currency is the
inventory module's counter, named "coin".

| Id | Name | Kind | Slot / use | Effect or stats | Source | Value | Milestone |
|----|------|------|------------|-----------------|--------|-------|-----------|
| `crate-night:wool_bale` | Bale of wool | cargo, stackable | none | 8 kg, smell none | Northfold | 22 | M1 |
| `crate-night:tarred_rope` | Coil of tarred rope | cargo, stackable | none | 6 kg, smell tar | Northfold, Kettlemouth | 14 | M1 |
| `crate-night:pine_planks` | Pine planks | cargo, stackable | none | 10 kg, smell tar | Northfold | 11 | M1 |
| `crate-night:fox_fur` | Silver fox fur | cargo | none | 3 kg, smell none | Northfold | 81 | M1 |
| `crate-night:ship_lantern` | Ship's lantern | cargo | none | 2 kg, smell tar; set Captain's Cabin (`set_cabin`, M4) | Northfold | 54 | M1 |
| `crate-night:ivory_comb` | Walrus-ivory comb | cargo | none | 1 kg, smell none; set Curiosities (`set_curios`, M4) | Northfold | 126 | M1 |
| `crate-night:anchor_chain` | Length of anchor chain | cargo | none | 15 kg, smell tar | Northfold, Kettlemouth | 9 | M1 |
| `crate-night:stuffed_parrot` | Stuffed parrot | cargo | none | 2 kg, smell none; set Curiosities (M4) | Northfold, Unmarked | 27 | M1 |
| `crate-night:pepper_sack` | Sack of pepper | cargo, stackable | none | 5 kg, smell spice; set Spice Rack (`set_spice`, M4) | Saffra | 27 | M1 |
| `crate-night:cinnamon_bundle` | Bundle of cinnamon | cargo, stackable | none | 2 kg, smell spice; set Spice Rack (M4) | Saffra | 36 | M1 |
| `crate-night:star_anise_jar` | Jar of star anise | cargo | none | 1 kg, smell spice; set Spice Rack (M4) | Saffra | 45 | M1 |
| `crate-night:saffron_tin` | Tin of saffron | cargo | none | 1 kg, smell spice; set Spice Rack (M4) | Saffra | 108 | M1 |
| `crate-night:coffee_pot` | Brass coffee pot | cargo | none | 3 kg, smell none; set Dinner Service (`set_dinner`, M4) | Saffra | 63 | M1 |
| `crate-night:silk_carpet` | Silk carpet | cargo | none | 9 kg, smell spice | Saffra | 162 | M1 |
| `crate-night:mouldy_dates` | Mouldy dates | cargo, stackable | none | 4 kg, smell rot | Saffra, Unmarked | 0 | M1 |
| `crate-night:iron_ingot` | Iron ingot | cargo, stackable | none | 10 kg, smell none | Kettlemouth | 18 | M1 |
| `crate-night:ballast_bricks` | Ballast bricks | cargo, stackable | none | 12 kg, smell none | Kettlemouth, Unmarked | 2 | M1 |
| `crate-night:cannonball` | Cannonball | cargo, stackable | none | 8 kg, smell none | Kettlemouth | 7 | M1 |
| `crate-night:bronze_bell` | Bronze ship's bell | cargo | none | 14 kg, smell none | Kettlemouth | 144 | M1 |
| `crate-night:pocket_watch` | Pocket watch | cargo | none | 1 kg, smell none; set Captain's Cabin (M4) | Kettlemouth, Unmarked | 99 | M1 |
| `crate-night:gold_bar` | Gold bar | cargo | none | 12 kg, smell none | Kettlemouth, Unmarked, Quiet Crate | 396 | M1 |
| `crate-night:perfume_flask` | Flask of perfume | cargo, stackable | none | 1 kg, smell perfume | Lisle | 72 | M2 |
| `crate-night:silk_bolt` | Bolt of silk | cargo | none | 3 kg, smell perfume | Lisle | 63 | M2 |
| `crate-night:porcelain_plate` | Porcelain plate | cargo, stackable | none | 1 kg, smell none; set Dinner Service (M4) | Lisle | 45 | M2 |
| `crate-night:crystal_decanter` | Crystal decanter | cargo | none | 2 kg, smell perfume; set Dinner Service (M4) | Lisle | 90 | M2 |
| `crate-night:opera_glasses` | Opera glasses | cargo | none | 1 kg, smell none; set Curiosities (M4) | Lisle | 81 | M2 |
| `crate-night:broken_glass` | Box of broken glass | cargo, stackable | none | 4 kg, smell perfume | Lisle | 0 | M2 |
| `crate-night:silver_cutlery` | Silver cutlery | cargo | none | 2 kg, smell none; set Dinner Service (M4) | Lisle, Unmarked | 72 | M2 |
| `crate-night:salt_cod` | Salt cod | cargo, stackable | none | 4 kg, smell fish | Gullrock | 11 | M2 |
| `crate-night:oyster_barrel` | Barrel of oysters | cargo | none | 8 kg, smell fish | Gullrock | 32 | M2 |
| `crate-night:driftwood` | Driftwood | cargo, stackable | none | 5 kg, smell none | Gullrock | 2 | M2 |
| `crate-night:old_boot` | Old boot | cargo | none | 1 kg, smell fish; set Curiosities (M4) | Gullrock, Unmarked | 0 | M2 |
| `crate-night:ship_in_bottle` | Ship in a bottle | cargo | none | 2 kg, smell none; set Captain's Cabin (M4) | Gullrock | 72 | M2 |
| `crate-night:brass_sextant` | Brass sextant | cargo | none | 3 kg, smell none; set Captain's Cabin (M4) | Gullrock | 135 | M2 |
| `crate-night:pearl_pouch` | Pouch of pearls | cargo | none | 1 kg, smell fish | Gullrock, Unmarked, Quiet Crate | 270 | M2 |
| `crate-night:spoiled_catch` | Spoiled catch | cargo | none | 6 kg, smell rot | Gullrock | 0 | M2 |
| `crate-night:rum_cask` | Cask of rum | cargo | none | 9 kg, smell tar | Unmarked | 117 | M2 |
| `crate-night:customs_seal` | Customs seal | cargo | none | 1 kg, smell none. "Seized by order of the Crown." | Quiet Crate | 0 | M2 |
| `crate-night:marigold_figurehead` | The Marigold's figurehead | cargo | none | 20 kg, smell tar | Unmarked, Quiet Crate | 288 | M2 |
| `crate-night:marigold_ledger` | The Marigold's ledger | cargo | none | 3 kg, smell tar; triggers the ending beat for an Archivist (R41) | Quiet Crate | 720 | M2 |
| `crate-night:locked_strongbox` | Locked strongbox | cargo | use: `crate-night:use_strongbox` (consumed) | 8 kg, smell none; value 0 (the pawnbroker will not buy it); use pays from `crate-night:strongbox_table` (R36) | Unmarked | 0 | M4 |
| `crate-night:crate_note` | Crate note | note (tag `note`, not `cargo`) | none | 0 kg, smell none; becomes the next unlogged note (R37); removed at Closing | Unmarked, Quiet Crate | 0 | M4 |

42 items: 21 in M1, 19 more in M2, 2 in M4.

## Loot tables

The engine's loot tables are not used: crates are rolled by the
`auction` module from its own hidden content, because a crate needs its
contents rolled once at Preview and kept, not dropped on the ground.

### Lot draw (`crate-night:lot_draw`, hidden, M1; Unmarked, Lisle and Gullrock rows from M2)

| Origin | Weight | Size | Weight |
|--------|--------|------|--------|
| `crate-night:origin_northfold` | 20 | `crate-night:size_small` (2 rolls, tare 4 kg, opening 10) | 60 |
| `crate-night:origin_saffra` | 18 | `crate-night:size_large` (4 rolls, tare 9 kg, opening 20) | 40 |
| `crate-night:origin_kettlemouth` | 20 | | |
| `crate-night:origin_lisle` | 14 | | |
| `crate-night:origin_gullrock` | 18 | | |
| `crate-night:origin_unmarked` | 10 (at most one a round, R8) | | |

### Origin manifests (content type `crate-night:origin`, hidden)

Each row: item, weight (chance = weight / total of the rows present),
count range. "Expected value" is for planning and for the regulars'
price guide (computed by the module at boot, never sent to browsers).

**`crate-night:origin_northfold`** (stencil "NORTHFOLD", M1). Expected
value: small about 76, large about 153.

| Item | Weight | Count |
|------|--------|-------|
| wool_bale | 20 | 1-2 |
| tarred_rope | 20 | 1-2 |
| pine_planks | 20 | 1-3 |
| fox_fur | 12 | 1 |
| ship_lantern | 8 | 1 |
| anchor_chain | 8 | 1 |
| stuffed_parrot | 7 | 1 |
| ivory_comb | 5 | 1 |

**`crate-night:origin_saffra`** (stencil "SAFFRA", M1). Expected value:
small about 103, large about 207.

| Item | Weight | Count |
|------|--------|-------|
| pepper_sack | 24 | 1-2 |
| cinnamon_bundle | 18 | 1-2 |
| mouldy_dates | 18 | 1-2 |
| star_anise_jar | 14 | 1 |
| coffee_pot | 12 | 1 |
| saffron_tin | 8 | 1 |
| silk_carpet | 6 | 1 |

**`crate-night:origin_kettlemouth`** (stencil "KETTLEMOUTH", M1).
Expected value: small about 86, large about 172.

| Item | Weight | Count |
|------|--------|-------|
| iron_ingot | 25 | 1-2 |
| ballast_bricks | 20 | 1-2 |
| anchor_chain | 15 | 1 |
| cannonball | 15 | 1-3 |
| bronze_bell | 8 | 1 |
| pocket_watch | 8 | 1 |
| tarred_rope | 6 | 1 |
| gold_bar | 3 | 1 |

**`crate-night:origin_lisle`** (stencil "LISLE", M2). Expected value:
small about 123, large about 247.

| Item | Weight | Count |
|------|--------|-------|
| broken_glass | 24 | 1-2 |
| perfume_flask | 18 | 1-2 |
| silk_bolt | 15 | 1 |
| porcelain_plate | 15 | 1-2 |
| crystal_decanter | 10 | 1 |
| silver_cutlery | 10 | 1 |
| opera_glasses | 8 | 1 |

**`crate-night:origin_gullrock`** (stencil "GULLROCK", M2). Expected
value: small about 71, large about 143.

| Item | Weight | Count |
|------|--------|-------|
| salt_cod | 26 | 1-3 |
| driftwood | 18 | 1-2 |
| oyster_barrel | 15 | 1 |
| old_boot | 15 | 1 |
| ship_in_bottle | 8 | 1 |
| spoiled_catch | 8 | 1 |
| brass_sextant | 6 | 1 |
| pearl_pouch | 4 | 1 |

**`crate-night:origin_unmarked`** (no stencil, M2; strongbox and note
rows from M4). Expected value: small about 154, large about 308 with
the strongbox counted at its average payout.

| Item | Weight | Count |
|------|--------|-------|
| rum_cask | 16 | 1 |
| ballast_bricks | 16 | 1-2 |
| stuffed_parrot | 12 | 1 |
| old_boot | 10 | 1 |
| locked_strongbox (M4) | 10 | 1 |
| mouldy_dates | 8 | 1 |
| pocket_watch | 6 | 1 |
| silver_cutlery | 6 | 1 |
| crate_note (M4) | 6 | 1 |
| gold_bar | 4 | 1 |
| pearl_pouch | 4 | 1 |
| marigold_figurehead | 2 | 1 |

### The Quiet Crate (`crate-night:quiet_crate`, hidden, M2)

One roll; weight hint always 30 kg (R28); opening bid 20. From M4 it
also always holds one `crate_note`. Expected value about 318.

| Item | Weight | Count |
|------|--------|-------|
| customs_seal | 35 | 1 |
| pearl_pouch | 25 | 1 |
| gold_bar | 20 | 2 |
| marigold_figurehead | 12 | 1 |
| marigold_ledger | 8 | 1 |

### Strongbox payouts (`crate-night:strongbox_table`, hidden, M4)

| Coin | Weight |
|------|--------|
| 0 | 40 |
| 70 | 30 |
| 220 | 20 |
| 540 | 10 |

## Skills and status effects

None. The skills and stats modules are off.

## Quests

None. The quests module is off; the twelve crate notes carry the story
(see Notes below and `docs/story.md`).

## Dialogues

The dialogue module is off. Figures speak from line sets, content type
`crate-night:lines` (a list of lines, each with an optional cue).

| Id | NPC | Purpose | Opens shop / starts quest | Milestone |
|----|-----|---------|---------------------------|-----------|
| `crate-night:lines_vole_tips` | Vole | 11 rules tips on click between lots (at least 8) | No | M1 |
| `crate-night:lines_penhallow` | Penhallow | Greeting, big-sale line, "counter's closed" | Pawnbroker shop is opened by the counter tiles, not by talk | M1 |
| `crate-night:lines_harrow` | Harrow | 4 Last Lot lines and the parting line (R41) | No | M2 |
| `crate-night:lines_oyelaran` | Oyelaran | Closest-set hint, set-sold line, closed line | No | M4 |
| `crate-night:lines_minnow` | Minnow | 5 rules tips in order | No | M3 |
| `crate-night:lines_pell` | Old Pell | Seated, won, stepped back (2 each) | No | M3 |
| `crate-night:lines_rook` | Nan Rook | Seated, won, stepped back (2 each) | No | M3 |
| `crate-night:lines_sal` | Lucky Sal | Seated, won, stepped back (2 each) | No | M3 |
| `crate-night:lines_tobias` | Brother Tobias | Seated, won, stepped back (2 each) | No | M3 |

### Auctioneer banter (content type `crate-night:banter`)

| Id | Cue | Lines | Milestone |
|----|-----|-------|-----------|
| `crate-night:banter_open` | Gathering | 4 | M1 |
| `crate-night:banter_preview` | Each round's Preview | 5 | M1 |
| `crate-night:banter_twist` | Right after the Preview line of a round with a twist (R35); fills in round, twist name and the twist's line | 3 | M4 |
| `crate-night:banter_call` | Each Call; fills in lot number, size, stencil, weight and smell | 6 | M1 |
| `crate-night:banter_jackpot` | Profit +100 or more | 6 | M1 |
| `crate-night:banter_good` | +10 to +99 | 6 | M1 |
| `crate-night:banter_wash` | -9 to +9 | 6 | M1 |
| `crate-night:banter_loss` | -10 to -59 | 6 | M1 |
| `crate-night:banter_disaster` | -60 or worse | 6 | M1 |
| `crate-night:banter_passed` | Passed in | 4 | M1 |
| `crate-night:banter_sellbreak` | Sell break starts | 3 | M1 |
| `crate-night:banter_lastlot` | Last Lot Preview | 3 | M2 |
| `crate-night:banter_lastcall` | Last Call | 3 | M1 |
| `crate-night:banter_closing` | Closing, names the winner | 4 | M1 |
| `crate-night:banter_closing_shared` | Closing with a shared win (R7), names the winners | 3 | M1 |
| `crate-night:banter_house_wins` | Closing when a regular wins | 3 | M3 |
| `crate-night:banter_ledger` | The ending beat (R41): Vole reads the ledger's first page, all three lines in order | 3 | M5 |

## Shops

| Id | Keeper | Stock | Buy-back | Milestone |
|----|--------|-------|----------|-----------|
| `crate-night:pawnbroker` | Gus Penhallow (opened by the `auction` module from the `pawn` tiles, no keeper range) | None. Buys: items tagged `cargo`; sell rate 1 (full value); items worth 0 are refused by the engine. | Yes, the engine's 6 slots | M1 |

## Other content types

### Crate sizes (`crate-night:crate_size`, M1)

| Id | Rolls | Tare | Opening price | Sprite |
|----|-------|------|---------------|--------|
| `crate-night:size_small` | 2 | 4 kg | 10 | `crate-night:spr_crate_small` |
| `crate-night:size_large` | 4 | 9 kg | 20 | `crate-night:spr_crate_large` |

### Collector's sets (`crate-night:set`, M4)

| Id | Name | Items | Items' value | Bonus | Pays |
|----|------|-------|--------------|-------|------|
| `crate-night:set_cabin` | Captain's Cabin | ship_lantern, pocket_watch, brass_sextant, ship_in_bottle | 360 | 400 | 760 |
| `crate-night:set_dinner` | Dinner Service | porcelain_plate, crystal_decanter, coffee_pot, silver_cutlery | 270 | 330 | 600 |
| `crate-night:set_spice` | Spice Rack | pepper_sack, cinnamon_bundle, star_anise_jar, saffron_tin | 216 | 210 | 426 |
| `crate-night:set_curios` | Cabinet of Curiosities | stuffed_parrot, old_boot, ivory_comb, opera_glasses | 234 | 270 | 504 |

### Round twists (`crate-night:twist`, M4)

| Id | Name | Effect (R35) | Vole's line |
|----|------|--------------|-------------|
| `crate-night:twist_fast_clock` | Fast Clock | Steps every 350 ms (7 ticks) | "I have a train to catch!" |
| `crate-night:twist_open_lid` | Open Lid | Each lot's hint card names one item drawn from its contents | "Lids are loose tonight. Have a peek." |
| `crate-night:twist_damp_hold` | Damp Hold | Smell hints read "damp" | "The hold flooded. Everything smells of bilge." |
| `crate-night:twist_customs_duty` | Customs Duty | Winner pays price plus 10 percent, rounded up | "The Crown takes its tenth, as ever." |

### Regulars (`crate-night:regular`, M3)

"Guide" is the module's expected value for the lot's origin and size
(318 for the Quiet Crate). A regular enters a lot if its ceiling is at
least the opening price, stays in until the next price would pass its
ceiling, and bids its ceiling (capped by its coin) in the sealed Last
Lot.

| Id | Figure | Strategy | Ceiling |
|----|--------|----------|---------|
| `crate-night:strat_steady` | Old Pell | Steady | guide x 0.85 |
| `crate-night:strat_nose` | Nan Rook | Nose | guide x 1.3 if the smell is spice or perfume; x 0.5 if rot; otherwise x 0.8 |
| `crate-night:strat_gambler` | Lucky Sal | Gambler | guide x a seeded random number from 0.6 to 1.5, drawn per lot |
| `crate-night:strat_miser` | Brother Tobias | Miser | guide x 0.5, always enters |

Seating order when regulars fill a table: Pell, Rook, Sal, Tobias.
Each is a `crate-night:regular` file (`content/regular/reg_<name>.json`)
with its figure sprite, strategy (`steady`, `nose`, `gambler`, `miser`),
line set and seating order; ceilings are rounded down to whole coin. The
Quiet Crate's guide is its own manifest's expected value (about 318).

### Notes (`crate-night:note`, hidden, M4)

Each note has its number, act and full text (about 60 to 120 words),
written from the beats in `docs/story.md` (Quests). Shown in the note
reader when found and in the Logbook afterwards.

| Id | Number | Act | Milestone |
|----|--------|-----|-----------|
| `crate-night:note_01` | 1 | 1 | M4 |
| `crate-night:note_02` | 2 | 1 | M4 |
| `crate-night:note_03` | 3 | 1 | M4 |
| `crate-night:note_04` | 4 | 1 | M4 |
| `crate-night:note_05` | 5 | 2 | M4 |
| `crate-night:note_06` | 6 | 2 | M4 |
| `crate-night:note_07` | 7 | 2 | M4 |
| `crate-night:note_08` | 8 | 2 | M4 |
| `crate-night:note_09` | 9 | 3 | M5 |
| `crate-night:note_10` | 10 | 3 | M5 |
| `crate-night:note_11` | 11 | 3 | M5 |
| `crate-night:note_12` | 12 | 3 | M5 |

### Titles (`crate-night:title`, M5)

| Id | Name | Earned by (R39) |
|----|------|-----------------|
| `crate-night:title_regular` | Regular | 5 matches played |
| `crate-night:title_sharp_eye` | Sharp Eye | A single lot with +200 profit or more |
| `crate-night:title_collector` | Collector | Each of the 4 sets sold at least once |
| `crate-night:title_archivist` | Archivist | All 12 notes logged |
| `crate-night:title_favourite` | Auctioneer's Favourite | 10 wins |

### Placed entity types (`auction` module)

| Id | What | Milestone |
|----|------|-----------|
| `crate-night:figure` | A standing person: sprite, name, line set | M1 |
| `crate-night:plinth_crate` | The crate on a dock plinth during Preview: size sprite, stencil label, lot number; click opens the hint card | M1 |
| `crate-night:last_lot_stand` | Where the Quiet Crate stands during the Last Lot's Preview (R28); click opens the hint card | M2 |
| `crate-night:stage_crate` | The crate on the lot stand during Call, Clock and Reveal; cracks at Reveal | M1 |

### Tilesets and sprites

| Id | What | Milestone |
|----|------|-----------|
| `crate-night:ts_hall` | Hall tileset, drawn by `art-scripts/hall.mjs`: floor, brick wall, stage floor, rail (blocks walking, not sight), pad (tag `pad`), booth back (tag `booth_back`), plinth (blocks), counter and table (block), pawn tile (tag `pawn`), collector tile (tag `collector`), signing pad (tag `sign`, unused since M3), door closed (blocks, tag `door_closed`) and open (tag `door`) | M1 |
| `crate-night:ts_quay` | Quay tileset, drawn by `art-scripts/quay.mjs` (lamp and water animated): cobbles, brick front and doors (block), water (blocks), edge stones, bollard (blocks), crate stack (blocks), rope coil and bench (block), lamp post (blocks), signing pads of table A (tags `sign`, `table_a`) and table B (tags `sign`, `table_b`), signing table and notice board (block) | M3 |
| `crate-night:spr_crate_small`, `crate-night:spr_crate_large` | Crate sprites, idle and a four-frame crack (`art-scripts/figures.mjs`) | M1, M5 (final) |
| `crate-night:character`, `crate-night:character_booth_1` to `crate-night:character_booth_8` | The player character, plain (the quay) and in the colour of each booth (a seat's player in the hall), `art-scripts/figures.mjs` | M5, #125 |
| `crate-night:spr_figures` | One sheet with the 9 figures, two idle frames each (`art-scripts/figures.mjs`) | M1 (placeholder), M5 (final) |
| `crate-night:spr_items` | One sheet with the 42 item icons, each an animation named after its item, plus `coin` (also `idle`, the currency) and `bundle` (`art-scripts/items.mjs`) | M1 (placeholder), M5 (final) |

### Particles (particles module)

| Id | Effect | Cue | Milestone |
|----|--------|-----|-----------|
| `crate-night:p_splinters` | Burst of brown wood chips, gravity down | Reveal, bands good, wash, loss | M2 |
| `crate-night:p_jackpot` | Gold sparkle, additive blend, rising | Reveal, band jackpot | M2 |
| `crate-night:p_dud` | Grey puff, slow | Reveal, band disaster | M2 |
| `crate-night:p_pad_glow` | Soft warm glow attached to a seat that is in the lot; shown with reduced motion too | While in during Clock | M2 |
| `crate-night:p_inspect` | Small ring of motes over a crate being inspected (seen by all: everyone knows who leaned in, not what they heard); shown with reduced motion too | Inspect | M2 |
| `crate-night:p_dust` | Slow drifting dust, steady emitter | Dock floor | M2 |
| `crate-night:p_lamp` | Lamp flicker motes, steady | Quay lamps | M5 |

### Sounds and music (audio module)

| Id | Kind | Milestone |
|----|------|-----------|
| `crate-night:snd_gavel` | Gavel, on knock-down | M2 |
| `crate-night:snd_tick`, `crate-night:snd_tick_fast` | Clock step, normal and Fast Clock | M2 |
| `crate-night:snd_call_bell` | Bell at each Call | M2 |
| `crate-night:snd_crack` | Crate breaking open | M2 |
| `crate-night:snd_cheer`, `crate-night:snd_groan`, `crate-night:snd_gasp` | Crowd: jackpot, loss and disaster, passed-in | M2 |
| `crate-night:snd_step_out` | Wooden creak when a seat steps off its pad | M2 |
| `crate-night:snd_coin` | Coins, on a sale to the pawnbroker or collector | M2 |
| `crate-night:snd_inspect` | Muffled rattle, to the inspecting player only | M2 |
| `crate-night:snd_note` | Paper unfolding | M4 |
| `crate-night:snd_strongbox` | Lock and spring | M4 |
| `crate-night:mus_hall` | Hall music, jaunty, loops | M5 |
| `crate-night:mus_quay` | Quay music, calm accordion-like loop | M5 |
| `crate-night:amb_harbour` | Gulls, water, rope creak | M5 |

## Scripts the game needs

| Script / module | Trigger | Does | Rule |
|-----------------|---------|------|------|
| `auction`: seating | Players stepping on and off `sign` tiles; per-tick check | Tracks signed players per table, runs the start countdown, fills with regulars, refuses when 12 halls run | R1-R4 |
| `auction`: match start | Countdown ends | Creates the match (and from M3 its hall copy), sets coin to 300, clears bags, places seats at the gathering spot | R4, R5 |
| `auction`: phase runner | Every tick | Advances phases on their tick counts; emits phase events for HUD, sound and banter | R6 |
| `auction`: lot roller | Preview starts | Draws origins and sizes, rolls contents into server memory, computes hints, places plinth crates | R8-R12, R28 |
| `auction`: inspect | Inspect intent | Checks range, one per Preview, 2 s still; sends the item count to that player only | R13 |
| `auction`: booths | Preview end; Sell break and Last Call start | Moves seats into and out of booths with the map transfer | R14 |
| `auction`: clock | Call end and every step | Reads which seats stand on their pads, steps the price, drops seats that stepped off or are short of coin, knocks down or passes in | R15-R20 |
| `auction`: no-transfer guards | Player drop and pick-up intents in hall maps | Refuses drops; lets only the seat an item was dropped for pick it up | R27 |
| `auction`: payment and reveal | Knock-down or pass-in | Takes coin, gives contents (overflow to the ground), emits the reveal event, picks a banter line, updates standings | R21-R24 |
| `auction`: sealed bid | Bid intents in the Last Lot | Keeps each seat's bid server-side, resolves highest bid and ties | R29 |
| `auction`: counters | Seats on `pawn` tiles; phase changes | Opens the pawnbroker shop on a counter tile during selling phases, closes it off the tile or at phase end | R25, R26 |
| `auction`: closing | Closing | Decides the winner, removes leftover items, hands results to `logbook`, sends seats back | R7, R38 |
| `auction`: connections | Login, logout, `/leave` | Keeps seats through disconnects, returns players to booth or floor, ends a match with no human for 60 s | R30, R31 |
| `auction`: regulars | Call end, every step, Sealed bid, Sell break | Decides regulars' entry, stepping back and bids from hints; sells their cargo | R32 |
| `auction`: hall channel | Chat in a hall copy | A chat channel whose audience is the players in the same copy; system lines only to the match | R33 |
| `auction`: collector | Seats on `collector` tiles in selling phases | Opens the collector's panel; Sell Set intent checks and pays | R34 |
| `auction`: twists | Preview of rounds 3-5 | Draws a twist without repeats, applies it to the round | R35 |
| `crate-night:use_strongbox` | Using a locked strongbox (item `onUse`) | Refuses outside selling phases (item kept); otherwise asks `auction` for a hidden roll and pays coin | R36 |
| `logbook`: notes | A crate note enters a winner's bag | Picks the next unlogged note, logs it, opens the note reader | R37 |
| `logbook`: records and titles | Closing results from `auction` | Updates the character's record, earns titles, updates best nights | R38-R40 |
| `logbook`: ending beat | Reveal of a Quiet Crate holding the ledger won by an Archivist | Plays `banter_ledger` to the match, removes Harrow's figure from that hall, marks "ledger read" | R41 |
