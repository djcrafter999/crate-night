# Crate Night: milestones

From the scaffolded starter game to launch in six milestones. Every
milestone ends with something playable in two or more browser tabs and
checked by scenario tests. Rule numbers are from `docs/design.md`;
content ids from `docs/content.md`; acts from `docs/story.md`.

| # | Name | Goal | Size |
|---|------|------|------|
| M1 | First auction | A complete match of clock auctions, on placeholder art, in one shared hall | M |
| M2 | A full night | All six ports, inspect, the sealed-bid Last Lot, banter, particles and sounds: the whole match as designed | M |
| M3 | Many tables | The quay, a hall copy per match, regulars for short tables, disconnects and leaving | M |
| M4 | Sets, twists and notes | The collector, round twists, strongboxes and the first two acts of the crate notes | M |
| M5 | Look, sound and logbook | Final art and audio, the Logbook panel, titles, best nights and the ending | M |
| M6 | Balance, load and launch | Numbers tuned with bot tables, 12 matches at once tested, deployed and launched | S |

## M1: First auction

**Goal.** Four players in one hall can sign up, play five rounds of
clock auctions on crates from three ports, sell to the pawnbroker
between rounds, and see a winner at closing time.

**Includes.**
- The engine config with five modules off the kit (inventory, shops,
  chat on; particles and audio added in M2) and the `auction` module
  (design.md, Modules; engine-notes.md).
- `crate-night:hall` with the hall layout and its signing table, on
  the scaffold's placeholder tiles (content.md, Maps).
- Seating on the hall's signing pads with the 4-player countdown (R1,
  R2), the stake (R5), the running order without the Last Lot (R6:
  round 5 goes straight to Last Call in M1), winner (R7).
- Lots from Northfold, Saffra and Kettlemouth, small and large (R8,
  R9), all three hints (R10 to R12), hint cards on plinth crates.
- Booths, Call, clock, stepping out, out of coin, knock-down, pass-in
  and paying (R14 to R21).
- Reveal on the lot board, banter by band as system lines (R22, R23),
  standings (R24).
- The pawnbroker on the counter tiles (R25, R26); no transfers (R27).
- Figures Vole and Penhallow; the 21 M1 items.

**Done when.**

- [ ] `npx flagstone validate` passes with the starter content gone.
- [ ] Scenario tests cover R1, R2, R5 to R12, R14 to R27, with bot
  players on simulated time.
- [ ] A scenario test plays a full M1 match with 4 bots bidding by
  simple strategies and checks the standings add up: final coin equals
  300 minus prices paid plus sales.
- [ ] A test checks that no message sent to any client before a lot's
  Reveal contains that lot's item ids (R9).
- [ ] A headless screenshot shows the hall with four players in booths,
  the clock board and the standings.

**Playtest.** Open four tabs, sign all four on the pads, and play a
match. Try stepping out at once, holding to the end, two tabs stepping
out on the same step, and a tab with too little coin. Sell between
rounds; try selling during a round.

**Risks.** Reading pad occupancy every tick and moving seats in and
out of booths could feel laggy if transfers are slow. Fallback: keep
seats on the dock floor and make the pads a row of tiles on the floor
with walls between, accepting that a player could stand on someone
else's pad (refuse it in the clock logic, which then reads "your own
pad" only).

## M2: A full night

**Goal.** A match plays exactly as designed: six ports, private
inspects, the sealed-bid Last Lot, an auctioneer who talks, and crates
that burst and thud.

**Includes.**
- Lisle, Gullrock and Unmarked manifests and their 19 new items; the
  Quiet Crate (content.md, Loot tables).
- Inspect (R13) with its particle and private sound.
- The Last Lot: Quiet Crate hints and sealed bid with the bid panel
  (R28, R29); the full running order (R6).
- Harrow's figure and lines; the Prologue (story.md).
- All banter sets of M1 and M2; Vole's tips on click.
- Particles module on with the M2 effects; audio module on with
  placeholder sounds for every M2 sound (content.md).
- The hall chat channel (R33).

**Done when.**

- [ ] Scenario tests cover R6 (full order with timings), R13, R28,
  R29 and R33.
- [ ] A test checks the browser never receives the `origin`,
  `quiet_crate` or `lot_draw` content (they are server-only).
- [ ] A test rolls 2,000 lots per origin and size on a fixed seed and
  checks the average value is within 10 percent of content.md's
  expected value.
- [ ] A screenshot of a Reveal shows the lot board with contents,
  value, price and profit, and the jackpot particles.
- [ ] `npx flagstone validate` passes with every sound file present.

**Playtest.** Four tabs. Inspect a crate in one tab and check the
others see only the ring of motes. Bid in the Last Lot with all four;
check nobody sees anyone else's bid until the Reveal. Listen to a whole
match.

**Risks.** The sealed bid panel is the first custom input panel. If it
is fiddly, fall back to plus and minus 5 buttons only.

## M3: Many tables

**Goal.** A public server works: players arrive on the quay, sign at a
table, play in their own hall copy while other tables play in theirs,
and a short table gets house regulars.

**Includes.**
- `crate-night:quay` with two signing tables, the notice board with
  the rules card, Minnow (content.md, Maps).
- The `perMatch` instance policy and the 12-hall cap (R4); seating
  moves to the quay (R1, R2); the hall loses its signing table; the
  door and the return trip (R6).
- Regulars: four figures with their strategies and lines (R3, R32,
  `banter_house_wins`).
- Disconnects and `/leave` (R30, R31).

**Done when.**

- [ ] Scenario tests cover R1 to R4 on the quay, R30, R31 and R32.
- [ ] A scenario test runs 3 matches at once with 4 bots each and
  checks no bid, chat line, banter, sound or reveal crosses between
  hall copies.
- [ ] A scenario test with 2 bots signed for 60 s gets a 4-seat match
  with 2 regulars and plays it to Closing.
- [ ] A screenshot shows the quay with both signing tables.

**Playtest.** Six tabs: four at table A, two at table B. Check table B
gets regulars after a minute, both matches run, and chat stays in each
hall. Close a tab mid-lot and reopen it.

**Risks.** If a custom instance policy cannot be asked to put a given
player into a given copy, fall back to `perParty` with the module
forming a hidden party per match (the parties module would then be
turned on, without its UI), and note it in engine-notes.md.

## M4: Sets, twists and notes

**Goal.** Matches have more to think about (sets worth holding, rounds
that change the rules, strongboxes to gamble on) and the story starts
turning up in winning crates.

**Includes.**
- The collector's table, panel and four sets (R34); Oyelaran.
- Round twists in rounds 3 to 5 (R35).
- The locked strongbox and its hidden payouts (R36).
- The `logbook` module: crate notes 1 to 8 with the note reader, and
  placeholder texts for notes 9 to 12 (R37,
  Acts 1 and 2), and the saved record (R38).
- The M4 sounds (note, strongbox).

**Done when.**

- [ ] Scenario tests cover R34 to R38.
- [ ] A test finds 12 notes in a row for one character in order and
  then gets a blank page.
- [ ] A test checks the strongbox payout table and the note texts never
  reach a browser before use or discovery.
- [ ] A screenshot shows the collector's panel with a set ready to sell.

**Playtest.** Four tabs over two matches. Hold set pieces instead of
selling them. Play through a Customs Duty round and check a seat with
too little coin for price plus duty drops out. Win an Unmarked crate
and read the note.

**Risks.** Sets could make holding cargo dominate selling. The M6
balance runs check that a set-chasing bot does not beat a plain
reading bot by more than about 15 percent.

## M5: Look, sound and logbook

**Goal.** The game looks and sounds finished, the story can be
finished, and players have records and titles to chase.

**Includes.**
- Final tilesets, figures, crates and item icons, sourced as in
  art-and-audio.md; CREDITS.md complete.
- Final sounds, hall and quay music, harbour ambience; quay lamps.
- UI theme and final layouts of the clock board, lot board, standings,
  hint card, bid panel and note reader.
- The Logbook panel, titles and `/title` (R39), best nights on the
  notice board (R40).
- Notes 9 to 12 (Act 3) and the ending beat (R41).
- The rules card and Vole's tips reviewed for a first-time player.

**Done when.**

- [ ] No placeholder art or sound is left (a check lists every sprite
  and sound and its source in CREDITS.md).
- [ ] Scenario tests cover R39, R40 and R41.
- [ ] Screenshots of the quay, a Preview, a Clock and a Reveal are
  attached to the milestone's last PR.
- [ ] `npx flagstone validate` and `npx flagstone test` pass.

**Playtest.** A full match with four people who have never played,
given only the rules card. Note where they hesitate.

**Risks.** A paid art pack keeps the repository private; a free pack
(listed in art-and-audio.md) is the default so the game can stay
public.

## M6: Balance, load and launch

**Goal.** The numbers are right, the server holds 12 matches at once,
and the game is live.

**Includes.**
- Balance runs with bot tables (design.md, Progression and economy);
  tuning of manifests, stake, opening prices and set bonuses.
- A load test with 96 bots in 12 matches.
- Deployment with the scaffold's Docker, Caddy and systemd files; a
  launch checklist.

**Done when.**

- [ ] A balance report in `docs/balance.md` (made by a scenario run of
  200 bot matches) shows the winner's median final coin between 500 and
  800, a never-bid bot losing in at least 90 percent of matches, and
  no strategy winning more than 40 percent of 4-seat matches.
- [ ] The load test keeps tick p99 under 50 ms with 96 bots in 12
  matches for 20 minutes.
- [ ] The game runs on the production host behind Caddy with backups of
  the SQLite file, and a smoke test plays one match on it.

**Playtest.** An open evening with as many people as can be found; at
least two full tables at once.

**Risks.** Balance might call for changing a rule (for example the
stake). Change design.md in the same PR as the content.

**Status (19 December 2026).** The balance and load targets are met:
`docs/balance.md` has the runs (median winner 686 coin, never-bid
loses 96%, no strategy over 39%) and the load test (tick p99 at most
14.3 ms with 96 bots in 12 matches). Going live is held until there is
a production host: the deploy workflow, smoke test, operations guide,
soak test and release notes are built, and #62, #63, #64 and #66 stay
open for the steps that need the server. Report:
[Crate Night: M6 report](https://claude.ai/artifact/SHPXjVoXggqk35gUR1UfZJ).
