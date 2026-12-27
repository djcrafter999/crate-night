# Crate Night: engine notes

- **Targets:** Flagstone v1.4.0, checked 2026-12-27 (the packet was written for v1.1.1;
  see "Changes since v1.1.1" below)
- **Packet made:** 2026-12-16, Game Studio round 2026-12-v1.1.1-r6
- **Engine versions are pinned exactly** in `package.json`.

## Changes since v1.1.1

Checked against the engine CHANGELOG for 1.1.2 to 1.4.0 and the
v1.4.0 server API (`ServerContext` in `@flagstone-engine/server`).

- **1.2.0 `flagstone capture`** drives one player in the real browser
  client with bots as the others and saves PNG stills and GIFs; a failed
  check exits 1. Use it for every milestone's headless screenshot check
  and for playtest clips (M1 "Done when", the M6 launch clips).
- **1.2.0 guild plots, 1.1.3 npc, combat and map-render fixes:** these
  modules are off in this game; nothing changes.
- **1.1.2 Node 24 exit fix:** the dev machine and CI need Node 24.11 or
  newer (`.nvmrc` from the scaffold says 26).
- **Intent guards already exist** (`ctx.guard(check)` runs before every
  intent of any module and returns a refusal code). So the first gap
  below is mostly covered: the auction module guards `inventory:drop` in
  hall maps directly, and the pallet workaround is not needed for drops.
  The guard is given only the intent's name, not its payload, so it
  cannot tell which ground item a `pickUp` targets. Ground items the
  game itself puts down use `inventory.spawnGround(..., owners)` with
  the seat's character as the only owner and `ownershipMs` raised to
  cover a match, which gives R27's "only the seat it was dropped for".
- **Instance policies exist** (`instancePolicies` in the module and
  `ctx.instancePolicy(name, resolve)`). The `perMatch` policy needs no
  instances module, as planned.
- **1.2.2 centre windows** draw above the corner panels, so the Logbook,
  the note reader and the rules card are no longer covered by the chat or
  the table HUD (#121). The game had no workaround to take out.
- **1.2.1 and 1.2.2, the other fixes** (walkers at doors, arrivals on
  portals, `onSpawn` at boot, point sounds in map copies, `reach` floors,
  trade requests, private resources): the game has no workaround for any
  of them. Sounds are still sent to named players on purpose, so that
  only a match's own seats hear them.
- **1.3.0 walking fixes:** a long walk goes around an entity standing in
  its way instead of stopping, and a bot's `moveTo` waits for a slower
  walker in front of it. The game needed no change.
- **1.3.0 saves** write only what changed on a map. The saved format is
  the same, so existing worlds load as before.
- **Moving a spawned entity** needs no engine change: setting its
  `Position` moves it (checked on 1.3.0; see "Moving a figure without
  the npc module").
- **1.4.0 needed no change in the game.** All 177 tests pass, a save made
  on 1.3.0 loads the same on both, and there is no database migration.
  48 bot matches with the same seeds end the same as on 1.3.0.
- **1.4.0 command `aliases`** end the prefix gap for `/leave`, `/logbook`
  and `/title`. The game does not use them yet: #98.
- **1.4.0 `ctx.guard(Intent, check)`** also gives a guard the intent's
  data. Not needed: every drop is refused, and ground items have owners.
- **1.4.0 `ctx.savedStore`** commits a module's store with the next save.
  The logbook still uses `ctx.store`, which works as before.
- **1.4.0 memory setting:** the `Dockerfile` and
  `deploy/crate-night.service` already set
  `MALLOC_MMAP_THRESHOLD_=1048576` (docs/balance.md, Memory).
- **1.4.0, the rest** (containers, plots, skills, npc, combat respawn, the
  dialogue double click, sounds in one map copy) is for modules this game
  has off, or adds what it does not need: sounds go to named players.
- **Still open:** per-copy item data (the logbook workaround stands).

## Modules

| Module | On? | Config that matters (in words) | Why |
|--------|-----|--------------------------------|-----|
| inventory | Yes (M1) | Bag of 30 slots; equipment slots left at default but unused; currency is the counter named "coin"; ground-item decay at the default 120 s, ownership raised to 600 s so a winner's overflow stays theirs until it decays (R21, R27); the auction module's `ctx.guard` refuses `inventory:drop` everywhere (`no_drops`). | Cargo, coin, overflow on the ground (R5, R21). |
| shops | Yes (M1) | One shop, `crate-night:pawnbroker`: no stock, buys items tagged `cargo`, sell rate 1, buy-back 6 slots. Opened from the auction module without a keeper, so the shops range setting does not matter. | Selling at full value (R25, R26). |
| chat | Yes (M1) | Defaults for local, global and whisper; the auction module adds the `hall` channel; flood limit at default; `/leave`, `/rules`, `/logbook` and `/title` registered as commands by the game modules. | Trash talk, banter, hall isolation (R23, R33). |
| particles | Yes (M2) | Default maximum of 2,000 particles. | Reveal bursts, pad glow, inspect ring, dust (R23). |
| audio | Yes (M2) | Music volume 0.4; hall music `crate-night:mus_hall`, quay music `crate-night:mus_quay` (M5). | Bell, ticks, gavel, crowd (content.md). |
| instances | Only if needed (M3) | If the `perMatch` policy is provided by the auction module through the engine's policy hook it needs no module; turn instances on only if the fallback in M3's risks is used. | Hall copies (R4). |
| stats, flags, combat, npc, quests, dialogue, skills, trade, parties, guilds, pvp, building, lighting, weather | No | | No health, levels, combat, NPC behaviours, quests, dialogue trees or trading by design; flags are replaced by the logbook module's saved record. |

List the modules one by one in the game config; do not use the kit-rpg
preset (it would bring 11 modules the game does not want, including
trade, which would break R27). Project settings: tile size 32,
diagonal walking off, player walking time 200 ms per tile, start map
`crate-night:hall` in M1 and M2 and `crate-night:quay` from M3.

## Game-local modules

| Id | What it does | Depends on | Milestone |
|----|--------------|------------|-----------|
| `auction` | Content types `crate_size`, `origin` (hidden), `lot_draw` (hidden), `quiet_crate` (hidden), `strongbox_table` (hidden), `set`, `twist`, `regular`, `lines`, `banter`, and the placed entities `figure`, `plinth_crate`, `stage_crate`. Seating, the `perMatch` instance policy, match phases, lot rolling and hints, inspect, booths and the clock, sealed bids, payment and reveal, counters, collector, twists, regulars, disconnects and `/leave`, the `hall` chat channel, the guards of R27. Client: clock board, lot board, standings, hint card, bid panel, collector's panel, rules card. | inventory, shops, chat; particles and audio by event cues only | M1 (grows through M4) |
| `logbook` | Content types `note` (hidden) and `title`; the saved per-character record; note discovery and the note reader; titles and `/title`; best nights in its key-value store; the ending beat; the Logbook panel and `/logbook`. | inventory, chat, auction | M4 (titles, board, ending in M5) |

## Hooks and scripts

- **Formula hooks:** none (no combat, no XP).
- **Instance policy:** `perMatch`, declared by the auction module and
  provided with the engine's instance-policy hook: given a transfer
  request for a seated player, it returns the key of that player's
  match (`match-<n>`); anyone else gets no copy (refused). At most 12
  keys live at once (R4).
- **Moving players:** the map instance's transfer request (the
  mechanism portals use) moves seats into and out of booths and
  between the quay and a hall copy.
- **Tile tags claimed:** `pad` with a booth number, `booth_back`,
  `pawn`, `collector`, `sign` with a table letter (quay). The auction
  module reads seats' tiles each tick; no trigger scripts are needed,
  though `onEnter` triggers may be used for the counters.
- **Intent guards:** the auction module refuses `inventory:drop` from
  any player, anywhere, and `inventory:pickUp` of a ground item by
  anyone but the seat it was dropped for (R27). See Engine gaps if the
  engine offers no guard.
- **Hidden content:** `origin`, `lot_draw`, `quiet_crate`,
  `strongbox_table` and `note` are `serverOnlyContent`. Rolled contents
  and sealed bids live only in server memory until their Reveal.
- **Item scripts:** `crate-night:use_strongbox` (item `onUse`).
- **Chat channel:** `hall`, audience the players in the sender's hall
  copy; banter through system lines to the match's seats.
- **Audio and particles:** server `play` and `burst` calls addressed to
  the match's seats or hall copy, never map-wide.
- **Determinism:** every draw (lots, rolls, tie-breaks, banter lines,
  twists, the Gambler regular, strongbox payouts) uses the world's
  seeded RNG; phase times are counted in ticks; best nights store a
  match number, never a wall-clock date.
- **Admin commands the game relies on:** `chat:mute`, `chat:announce`,
  `instances:list` and `instances:close` (if the instances module is
  on), kick. The auction module adds `auction:matches` (moderator: list
  running matches with seats and phase) and `auction:end <match>`
  (admin: end a match without records).

## Performance budget

- **Players:** up to 96 at once (12 matches of 8), under the engine's
  measured 100. Most of the time players stand still in booths, so
  movement traffic is low.
- **Entities:** per hall copy 4 plinth crates, 1 stage crate, up to 5
  figures and up to 4 regular figures; about 140 server entities
  across 12 copies, far below the 1,000-NPC measurement. No NPC
  thinking at all.
- **Tick work:** per match per tick, one check of up to 8 seats'
  tiles; per step, one price update to up to 8 players. Clock updates
  are small events, 2 per second per match.
- **Bandwidth:** expect well under the measured 11.5 KB/s down per
  player; the M6 load test confirms tick p99 under 50 ms on 2 cores.
- **Particles:** under 100 alive in a busy Reveal.

## Engine gaps

### Guarding inventory drop and pick-up

_Status in v1.2.0: covered by `ctx.guard` and ground-item owners (see
"Changes since v1.1.1"). No engine issue needed unless the ownership
approach fails a test._

- **Needed for:** R27 (no transfers between players), M1.
- **Workaround in the game:** if the engine lets a module guard an
  intent (the way a game can guard `skills:use`), guard
  `inventory:drop` and `inventory:pickUp` in the auction module. If
  not: bag of 30 slots so overflow is rare, and overflow goes into a
  per-seat "pallet" list in the auction module that is paid out at the
  next Sell break at full value instead of being dropped; hide the bag
  window's drop zone with the theme.
- **Engine issue draft:** "Let modules veto inventory drop and pick-up."
  Games that run their own economies need to stop players handing
  items to each other through the ground. A hook that lets a module
  refuse `inventory:drop` and `inventory:pickUp` (with a refusal code)
  per player and per map would cover it, the same way modules can
  already refuse attacks with combat rules.

### Moving a figure without the npc module

- **Needed for:** regulars stepping on and off their pads, M3.
- **In v1.4.0:** not a gap. Setting the `Position` of an entity the
  game spawned moves it at once: it keeps its id, every player sees the
  move, the tile it leaves is free and the new one is taken. The engine
  does not check that the new tile is free; the game must.
- **What the game does:** `modules/auction/regulars-part.ts` moves a
  regular's figure between its booth's pad and back tile this way
  (`tests/regular-figures.test.ts`). It used to despawn the figure and
  spawn it again. No engine issue needed.

### Per-copy item data

- **Needed for:** crate notes, M4.
- **Workaround in the game:** one item id, `crate-night:crate_note`,
  for every note; which note it is lives in the logbook module, which
  decides at the moment the note is won (R37). No engine issue needed
  for this game.

### Choosing the chat window's default tab

- **Needed for:** R33, M2 ("make the hall channel the default tab in
  the hall").
- **In v1.4.0:** the chat client's `channel({ channel, label, slash,
  color })` adds a tab, but the window always opens on All, and plain
  lines typed under All go to `local`. Nothing lets a module pick the
  open tab or where All's lines go.
- **What the game does:** the `auction:hall` channel has its own Hall
  tab and `/h` from any tab; in M1 and M2 the hall is the only map and
  local chat (12 tiles) covers most of the dock floor. No workaround
  that reaches into the chat window's DOM.
- **Engine issue draft:** "Let a module choose the chat window's open
  tab per map." A game with a channel per place (a hall, a party room)
  wants it to be where typing goes while the player is there. A client
  API such as `chat.select(channel)` (or a `default: true` on
  `channel(...)` with a map filter) would cover it.

### Shops opened without a keeper do not close on distance

- **Needed for:** the pawn counter, M1.
- **Workaround in the game:** the auction module closes the shop when
  the seat leaves a `pawn` tile or the phase ends (R25). No engine
  issue needed.

### Player commands without a prefix

- **Needed for:** `/rules` (M3), `/leave` (R31, M3), `/logbook` and
  `/title` (M4, M5).
- **In v1.4.0:** closed for commands the server runs. A `player` command
  takes short `aliases`, and `/help` lists them. The client still has no
  slash hook, so `/rules`, which opens a card in the browser, needs a
  server command that tells the client to open it.
- **What the game does:** not changed yet. The commands carry the prefix
  (`/auction-leave`), and each has a button or key as the main way in:
  the notice board and R open the rules card. Tracked in #98.

### The login page's title

- **Needed for:** a newcomer's first screen (#160).
- **In v1.4.0:** the page and the login heading say "Flagstone"; the
  game's `name` is not used there.
- **What the game does:** `modules/auction/client.ts` (`ENGINE-GAP`) sets
  `document.title` when the page loads, and the login heading copies it.
  The engine team suggested and tested this. Remove it when the engine
  uses the game's `name`.
- **Status:** accepted on 2026-12-25. Not built, and not in 1.4.0.

### The shop window

- **Needed for:** the pawn counter, which only buys (#161).
- **In v1.4.0:** "For sale" is shown over an empty list, and each press
  sells or buys one item, though the intents take a count.
- **What the game does:** nothing.
- **Status:** accepted on 2026-12-25, buying included. Not built, and not
  in 1.4.0.

### Closing windows with Escape

- **Needed for:** newcomers, who try Escape first (#162).
- **In v1.4.0:** no window closes on Escape. A module can bind the key and
  close its own windows; the bag and the Sound window have no browser API
  to close them.
- **What the game does:** `modules/auction/windows.ts` (`ENGINE-GAP`)
  closes the newest of the game's own windows, then the shop through its
  `shops:close` intent. Remove it when the engine does this for every
  window.
- **Status:** accepted on 2026-12-25. Not built, and not in 1.4.0.

### The least number of tiles in view

- **Needed for:** seeing the whole rail from the outer booths in windows
  768 to 900 px high (#163).
- **In v1.4.0:** the zoom looks only at the window's shorter side, and a
  game has no setting for the least number of tiles to show.
- **What the game does:** nothing. The standings and the clock board name
  who is still in.
- **Status:** accepted on 2026-12-25. Not built, and not in 1.4.0. Zoom
  cannot go below 1, so a small window may still show fewer tiles than a
  game asks for.

### Name tags that run into each other

- **Needed for:** reading every seat's name while all eight stand in
  their booths, 2 tiles apart, in windows under 768 px high (#150).
- **In v1.4.0:** a name tag is one line at a fixed place, and a client
  module's `decorate` can change only its colour. Tags are not kept apart,
  so two 16-letter names overlap.
- **What the game does:** nothing in the booths. The standings list every
  seat's name with its booth number. The Gathering spaces its seats out
  instead (#108).
- **Status:** reported on 2026-12-25 and accepted by the engine project;
  the report is in #150. Not built, and in no release yet. The likely
  shape is two fields on `Decoration`: `label` replaces the shown name (an
  empty text hides the tag), and `labelOffset` moves it up or down in
  screen pixels, so every second booth's tag could sit higher. The
  renderer will not space tags out by itself.

### The size of text on the map

- **Needed for:** reading names and crate labels comfortably (#168).
- **In v1.4.0:** name tags are 10 px and floating text 11 px at every
  window size; a game has no setting for either.
- **What the game does:** nothing. The standings name every seat with its
  booth, and the lot board lists the crates.
- **Status:** accepted into the engine's backlog on 2026-12-25. Not being
  built yet, and no release is set.

### The page on a phone

- **Needed for:** someone who opens a link on a phone (#169). Touch play
  is out of scope.
- **In v1.4.0:** the page has no viewport tag, so a phone draws it 980 px
  wide and shrinks it: 12 px text shows at about 5 px.
- **What the game does:** nothing.
- **Status:** accepted on 2026-12-25, planned for the release after 1.4.0.

### The login screens' button colours

- **Needed for:** reading the buttons on the login and character screens.
- **In v1.4.0:** white on the default `--tw-ui-accent` is 3.08 to 1, and on
  `--tw-ui-danger` 3.63 to 1.
- **What the game does:** it sets its own colours through those variables
  (`installLoginTheme` in `modules/auction/theme.ts`), 4.5 to 1 or more.
  This is the engine's own way to theme them, so it stays.
- **Status:** the accent colour is planned for the release after 1.4.0.

### Where the engine's windows stand in a small window

- **Needed for:** the pawn counter in windows under about 1000 px wide, or
  zoomed in to 150% (#170).
- **In v1.4.0:** the shop, the bag and the chat have fixed sizes and
  places, and no setting for either. The shop covers part of the chat and
  the standings, and at 640 x 480 part of the bag.
- **What the game does:** it moves only its own boards
  (`modules/auction/layout.ts`).
- **Status:** accepted into the engine's backlog on 2026-12-25 as low
  priority, no release set. The overlap at phone size is looked at together
  with the phone page size (#169).
