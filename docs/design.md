# Crate Night: design

What the game is. Read this before changing the game, and keep it
current: when a rule, map or system changes, change it here in the same
commit. Plans and bugs are issues in this repository, not notes here.

## Pitch

Crate Night is a 15-to-20-minute auction party game for 4 to 8 players.
Once a month the Brackwater Customs House sells off unclaimed cargo, and
you are on the floor with 300 coin. Crates roll onto the dock with three
honest hints (an exact weight, a smell and a port stencil). You bid by
standing on the pad in your booth while the auctioneer's price climbs,
and you drop out by stepping back. The last one standing gets the crate,
it cracks open on stage in front of everyone, and the room finds out who
overpaid for a sack of mouldy dates and who stole a gold bar for 40
coin. Between rounds you flip your haul to the pawnbroker. Most coin at
closing time wins. It is for friends on a voice call and strangers on a
public server alike: the rules fit on one card, every lot resolves in
about 20 seconds, and the fun is reading the room.

## Pillars

1. **Every hint is true.** Weights are exact sums, smells follow a fixed
   order, stencils name the real manifest. Bidding is reading, never
   guessing, and the contents stay on the server until the reveal so
   nobody can cheat the read.
2. **The room is the game.** Who stays in, who steps back early, who has
   the coin to go higher: all of it is visible, so bluffing and nerve
   matter as much as arithmetic.
3. **Something cracks every 20 seconds.** No phase runs longer than
   40 seconds without a payoff on screen.
4. **One night, then go again.** A match is complete in itself.
   Nothing carries over that changes the odds; the logbook keeps records
   and story notes only.

## Players and sessions

- **Players per world:** up to 96 at once, in up to 12 matches of 4 to 8
  seats; every match plays in its own copy of the Customs Hall. Two or
  three players can start a match with house regulars filling the table
  to four.
- **How players relate:** competitive, every seat for themselves. No
  trading, no teams, no combat. The only interaction is bidding against
  each other, and chat.
- **First 10 minutes:** a new player arrives on Gullet Quay, reads the
  one-card rules (R; the notice board points to it) or hears them from
  Minnow, and stands on a signing pad. When
  the table fills they are moved into a copy of the Customs Hall,
  handed 300 coin, and walk the dock floor looking at four crates. They
  click one and lean in to hear it rattle. The rail moves them into
  their booth; the first lot is called; they step onto their pad and
  watch the price climb until their nerve breaks or they win. By minute
  ten they have won two or three crates, sold the lot to the pawnbroker
  and know who at the table always bids too high.
- **A typical session:** two or three matches back to back, 15 to 20
  minutes each, with a few minutes of chat on the quay between them.
- **Long-term goals:** the logbook. Twelve crate notes tell the story of
  the lost ship Marigold and only turn up in winning crates; four
  collector's sets, titles, and a best-night leaderboard on the quay.
  None of it changes the odds in a match.

## Core loop

- **Minute to minute (one lot, about 20 seconds):** read the lot's
  hints, decide a ceiling, step onto the pad at the call, watch the
  clock and the other pads, step back or hold, see the crate cracked
  and the profit or loss called out.
- **Round to round (about 2 minutes):** preview four crates on the
  dock and spend your one inspect; bid on four lots with a budget in
  mind; in the sell break, walk to the pawnbroker (and from milestone
  M4 the collector) to turn cargo back into coin for the next round.
- **Match (15 to 20 minutes):** five rounds and the sealed-bid Last
  Lot, then Last Call and Closing; the standings decide the night.
- **Long loop:** play more nights to find all twelve crate notes, sell
  each collector's set, earn titles and post a best night.

## Rules

Each rule has an id. Every rule is tested by at least one issue's "Done
when" in `docs/backlog.md`. Times are in server time (20 ticks a
second); "seeded RNG" is the world's seeded random source, never
anything else.

### Rules card

The R key opens the rules card; on the quay, a character with no matches
sees "New here? Press R for the rules, or click Minnow." on the signing tables' board (the
notice board opens the Logbook panel, which names the key too); Minnow
beside it says the same rules as five tips, in order. The card's lines
(`content/lines/lines_rules_card.json`; a test keeps them equal):

> Sign: walk onto a blue or orange signing pad by the tables. Four to eight seats make a night; with two or three players the house fills the rest. Every seat gets 300 coin.
>
> Read: click a crate for its card: exact weight, strongest smell, port. In the Preview, stand beside it and press E to count what is inside, once a round.
>
> Bid: when a lot is called, step up (W) onto the gold pad in front of your booth. The price climbs; step back and you are out. The last one on wins it.
>
> Sell: between rounds and at Last Call, Penhallow's counter on the east side pays full value for your haul. Press I to see your bag.
>
> Win: the Quiet Crate goes for one sealed bid each (B to bid). Most coin at closing time wins the night. R shows these rules, L your logbook.

Under the lines, a Credits button (or the H key) opens the credits
panel: every art, sound and music source in `CREDITS.md` with its
license (`content/lines/lines_credits.json`, one line per row; a test
keeps them equal), as CC-BY licenses would require.

### Seating and matches

- **R1. Signing.** A player signs for the next match by standing on a
  free signing pad (8 pads per signing table) and unsigns by stepping
  off. The two signing tables, A and B, are on Gullet Quay, where every
  player arrives (in M1 and M2 one table stood in the hall itself).
- **R2. Starting countdown.** When 4 pads are taken, a 20 s countdown
  starts and players may still sign; the match starts when it ends, or
  5 s after the 8th pad is taken if sooner. If signed players drop
  below 4 before the end, the countdown stops (unless R3 applies).
- **R3. Regulars fill short tables.** If 2 or 3 players have been
  signed for 60 s without a countdown, house regulars take the empty
  seats up to 4 and the 20 s countdown starts. Regulars never take a
  seat a human could have: if a human signs during the countdown, one
  regular gives up its seat to them.
- **R4. One hall copy per match.** Each match plays in its own copy of
  the Customs Hall (instance policy `perMatch`). At most 12 copies run
  at once; while 12 run, a full signing table does not start and its
  pads say "The hall is full: next table in a moment." Nobody but a
  match's seats can enter its copy.
- **R5. Stake.** When a match starts every seat has exactly 300 coin
  and an empty bag, whatever it had before.
- **R6. Running order.** Gathering 20 s; rounds 1 to 5, each a Preview
  of 25 s and then 4 lots; a Sell break of 40 s after each of rounds 1
  to 4; after round 5 the Last Lot (Preview 20 s, sealed bidding 15 s,
  Reveal 8 s); Last Call 40 s; Closing 15 s; then every seat goes back
  to where the match was signed (the hall floor in M1 and M2, the quay
  beside its table from M3). The hall door opens at Closing: a seat
  that steps through it goes back to the quay at once.
- **R7. Who wins.** At Closing the seat with the most coin wins. A tie
  goes to the seat that won more lots; still tied, they share the win.
  Anything left in a bag is removed and counts for nothing.

### Crates and hints

- **R8. Drawing lots.** Each round has 4 lots. Each lot draws an origin
  and a size with the seeded RNG from the lot draw table in
  `docs/content.md` (Lot draw); no round has more than one Unmarked
  lot (a second Unmarked draw is redrawn).
- **R9. Rolling contents.** A lot's contents are rolled when its
  round's Preview starts: 2 rolls for a small crate, 4 for a large
  one. Each roll picks one row of the origin's manifest by weight and a
  count within the row's range; the same item stacks. Contents never
  change after the roll, and no browser receives them (or the
  manifests) before that lot's Reveal.
- **R10. Weight hint.** The weight hint is exact: the crate's tare
  (small 4 kg, large 9 kg) plus each item's weight times its count, in
  whole kilograms.
- **R11. Smell hint.** The smell hint is the strongest smell among the
  contents, in the order rot, fish, spice, perfume, tar, none ("none"
  only if every item smells of nothing).
- **R12. Stencil hint.** The stencil hint names the origin; Unmarked
  crates read "no stencil". The size (small or large) is also shown.
- **R13. Inspect.** During a Preview, a player standing on any of the 8
  tiles around a crate may click it to lean in; after 2 s standing
  still they alone learn the total number of items inside (counting
  every item of a stack). Each player has one inspect per Preview;
  moving before the 2 s cancels it without using it up. Everyone in the
  hall sees that a player is inspecting a crate, never what they learn.

### The clock auction

- **R14. Booths.** When a Preview ends (the Last Lot's too), every seat
  is moved to the back tile of its own booth. A booth is walled on three
  sides with the rail in front, so only its owner can be in it. When a
  Sell break, the Last Lot's Preview or Last Call starts, every seat is
  moved to the hall floor outside its booth.
- **R15. The call.** Each lot opens with a 3 s Call. A seat standing on
  its booth's pad when the Call ends is in the lot; any other seat is
  out of it.
- **R16. The clock.** When the Call ends the price shows the lot's
  opening price (small 10, large 20) and rises one step every 500 ms:
  by 2 while the price is under 60, by 5 while it is under 150, and by
  10 from 150 up.
- **R17. Stepping out.** A seat that steps off its pad while the clock
  runs is out of the lot at once and cannot come back into it.
- **R18. Out of coin.** A seat whose coin is less than the next price
  is taken out of the lot at that step, before the new price shows.
- **R19. Knock-down.** When one seat is left in, the clock stops and
  the lot is knocked down to that seat at the price showing. If only
  one seat was in when the Call ended, it wins at the opening price. If
  every remaining seat leaves on the same step, the lot is knocked down
  to one of them, drawn with the seeded RNG, at the price showing.
- **R20. Passed in.** If no seat is in when the Call ends, the lot is
  passed in: nobody pays, and its contents are revealed anyway.
- **R21. Paying.** The winner's coin goes down by the price at
  knock-down and the contents go into their bag (30 slots). Anything
  that does not fit is dropped on their booth tile for them alone; it
  disappears after the engine's 120 s ground-item decay.

### Reveal and standings

- **R22. Reveal.** After every knock-down or pass-in there is a 5 s
  Reveal: the crate cracks on the stage, every seat's lot board shows
  the contents, their total value, the price and the profit (value
  minus price), and a system line names the winner and the price.
- **R23. Banter bands.** The auctioneer says one line chosen with the
  seeded RNG from the band the profit falls in: jackpot (+100 or
  more), good (+10 to +99), wash (-9 to +9), loss (-10 to -59),
  disaster (-60 or worse), and passed-in. The particle burst follows
  the band (gold sparkle for jackpot, splinters for good, wash and
  loss, grey puff for disaster).
- **R24. Standings.** Every seat's coin and lots won are shown to every
  seat at all times during a match, and the lot board keeps the last 4
  lots' results.

### Selling

- **R25. Pawnbroker.** During Sell breaks and Last Call, a player who
  steps on a pawn counter tile gets the pawnbroker's shop, which buys
  any cargo item worth more than 0 at its full value and sells nothing.
  The shop closes when they step off the counter or the phase ends.
  Buy-back (6 slots) works within the phase.
- **R26. Closed counters.** Outside Sell breaks and Last Call the
  counter tiles do nothing.
- **R27. No transfers.** No action moves coin or items between players:
  players cannot drop items (in a hall copy or on the quay), and a
  ground item can be picked up only by the seat it was dropped for (R21).

### The Last Lot

- **R28. The Quiet Crate.** After round 5 one Quiet Crate is rolled
  from its own manifest (one roll). Its weight hint always reads 30 kg
  ("packed to weight with straw"), its smell follows R11, its stencil
  reads "no stencil", and inspect works as in R13.
- **R29. Sealed bid.** For 15 s every seat may set, and change, one bid
  in the bid panel: a whole number from 20 to its coin. Nobody sees
  another seat's bid or whether it has bid. When time is up the highest
  bid wins and pays its own bid; ties are drawn with the seeded RNG;
  with no bids the crate is passed in. The Reveal lasts 8 s and shows
  every seat's bid.

### Leaving, regulars and chat

- **R30. Disconnects.** A seat whose player disconnects stays in the
  match: it is out of every lot whose Call ends while they are away and
  cannot bid in the Last Lot unless back. If they log back in during
  the match they arrive in their booth or on the hall floor as the
  phase needs. If no human seat is connected for 60 s the match ends at
  once without logbook records. The standings mark the seat "(away)"
  from the moment its connection drops until it is back. (Back within
  the engine's linger time, 10 s, the character never left: it was
  moved with the booths.)
- **R31. Leaving.** The `/leave` command during a match (or the
  standings panel's Leave button, clicked twice) sends the player to
  where they signed (the hall floor or the quay); their seat stays in
  the standings with the coin it had, marked "left", out of every remaining lot and the Last Lot, and gets
  no logbook record. They cannot go back into that match.
- **R32. Regulars.** A regular is a house bidder with 300 coin. It
  decides its ceiling for each lot from the public hints alone, using
  its strategy in `docs/content.md` (Regulars); it never sees contents
  or other seats' inspects. It enters a lot if its ceiling reaches the
  opening price (the Miser always), steps back once the next price
  would pass its ceiling, and in the Last Lot bids its ceiling, capped
  by its coin. At each Sell break and Last Call it sells everything to
  the pawnbroker at full value. It can win the night ("the house wins":
  Vole says a `banter_house_wins` line at Closing), and never gets a
  logbook record.
- **R33. Hall chat.** Lines typed in a hall copy reach only the players
  in that copy; the auctioneer's lines are system lines to that match's
  seats only. Global and whisper chat work as usual.

### Collector, twists and the logbook (from M4)

- **R34. Collector's sets.** During Sell breaks and Last Call, a player
  on the collector's table tiles who holds one of each item of a set
  can sell the set at once for the sum of its items' values plus the
  set bonus. Selling a set takes one of each item and nothing else.
  The collector's panel lists every set with the items held; Oyelaran
  names the set the player is closest to and what it still lacks.
- **R35. Round twists.** Rounds 3, 4 and 5 each draw one twist with the
  seeded RNG, never the same twice in a match, announced at the
  round's Preview: Fast Clock (steps every 350 ms), Open Lid (each
  lot's hints also name one item drawn from its contents), Damp Hold
  (every smell hint reads "damp") and Customs Duty (the winner pays
  the price plus 10 percent, rounded up; R18 counts the duty). The
  clock board shows the twist all round; the Last Lot has none.
- **R36. Locked strongbox.** A locked strongbox can be used from the
  bag only during Sell breaks and Last Call. Using it consumes it and
  pays coin from a hidden table: 0 (weight 40), 70 (30), 220 (20) or
  540 (10).
- **R37. Crate notes.** When a seat wins a crate note, it becomes the
  lowest-numbered of the 12 notes that character has not logged; it is
  logged at once and its text opens for them. A character with all 12
  gets a blank page instead (a regular's win logs nothing). A note
  counts as one item in an inspect. Notes are worth 0, cannot be sold and are
  removed at Closing.
- **R38. Logbook.** At Closing of a match that was not ended early,
  each human seat that did not `/leave` adds: one match played, one
  win if it won (shared wins count), its final coin as best night if
  higher, its best single-lot profit if higher, and the sets it sold.
- **R39. Titles.** Regular (5 matches), Sharp Eye (a single lot with
  +200 profit or more), Collector (each of the 4 sets sold at least
  once), Archivist (all 12 notes), Auctioneer's Favourite (10 wins). A
  player picks one earned title to show in standings
  (`/title <name>`; no name shows none); a title earned at
  Closing is named to its player in chat, and the Logbook lists them.
- **R40. Best nights.** The notice board on the quay shows the 10
  highest final coin totals ever, with the character name and the
  match number. Matches with regulars count. Every human seat that did
  not leave goes up at Closing; matches are numbered from 1 in the order
  they close (a match ended early has no number), and on equal coin the
  earlier night stays above.
- **R41. The ending beat.** When a seat whose character has logged all
  12 notes wins a Quiet Crate holding the Marigold's ledger, the
  auctioneer reads its first page to the whole match (three lines),
  Harrow's figure leaves that hall copy for the rest of the match, and
  the character's logbook marks the ledger as read. It happens at most
  once per character; later ledgers are ordinary cargo.

## Systems

### Match flow (game-local module `auction`)

Owns the phases of R6 for each match, the seating of R1 to R5, the
running order, Closing and the return trip. A match keeps its seats
(human or regular), coin snapshot for standings, lots won, phase and
the timer of the current phase. All timings are counted in ticks.
Phases: Gathering, Preview, Call, Clock, Reveal, Sell break, Last Lot
Preview, Sealed bid, Last Lot Reveal, Last Call, Closing.

### Lots and hints (`auction`)

Draws each round's 4 lots (R8), rolls their contents from the hidden
manifests (R9) and computes the three hints (R10 to R12). Manifests,
the Quiet Crate manifest, the strongbox table and note texts are game
content types marked `serverOnlyContent`, so they never reach a
browser; rolled contents live only in server memory until the Reveal.
During the Preview the 4 crates stand on the dock plinths as placed
entities showing their stencil and size; clicking one shows its hint
card. Inspect (R13) is an intent handled here.

### Booths and the clock (`auction`)

The rail has 8 booths, one per seat. The module moves seats into and
out of booths with the map's transfer (the mechanism portals use) and
reads each seat's tile every tick to know who is on a pad (R14 to
R21). The clock steps on tick boundaries: 500 ms is 10 ticks, 350 ms is
7 ticks.

### Sealed bid (`auction`)

The bid panel (R29) sends a bid intent the server checks against the
seat's coin; bids are kept server-side and sent to nobody until the
Reveal.

### Reveal and banter (`auction`, particles, audio, chat)

At knock-down the module emits a reveal event to the match's seats
with the contents, value, price and profit band (R22, R23). The
particles and audio modules play bursts and sounds on that event; the
auctioneer's line goes out through the chat module's system lines.
Banter lines are content (`crate-night:banter_*`), several per band.

### Selling (shops, `auction`)

The pawnbroker is an ordinary shop of the shops module with no stock,
a `buys` filter on the `cargo` tag and a sell rate of 1 (R25). The
`auction` module opens and closes it from the counter triggers and the
phase (R26). From M4 the collector's table is the module's own panel
(R34), because the shops module cannot pay a set bonus.

### Regulars (`auction`)

Four house bidders with fixed strategies (R32). A regular's seat is a
"purse" entity in the hall copy (a name, a bag and coin, no body) and
its figure is drawn apart (no npc module): the module shows it "on the
pad" or "stepped back" by moving the figure between its booth's pad and
back tile.
Regulars never leave their booths and are left out of booth moves.

### Twists and strongbox (`auction`, M4)

Round twists (R35) are content (`crate-night:twist_*`); the strongbox
is an item whose use script asks the module for a hidden roll (R36).

### Logbook (game-local module `logbook`, M4 to M5)

Saved per character: matches, wins, best night, best lot profit, sets
sold, notes found, ledger read, chosen title (R37 to R39, R41). The
auction module hands it each human seat's result at Closing; a player
who is gone by then gets it at their next login. The
best-nights board is kept in the module's key-value store (R40). The `/logbook` command, the L key
and the notice board on the quay open the Logbook panel.

## Progression and economy

- **No levels, no XP, no gear.** The stats module is off.
- **Currency:** one counter, "coin", that only means something inside a
  match. R5 sets it to 300 at the start of every match; it is not
  carried between matches (the logbook records results instead).
- **Sources:** selling cargo to the pawnbroker at full value, sets to
  the collector at value plus bonus, strongboxes.
- **Sinks:** winning lots; Customs Duty in that twist.
- **Pacing targets:** the average crate is worth about 150 coin (small
  crates 70 to 155, large 145 to 310, depending on the port, before set
  bonuses). The stake buys about two crates, so a seat has to choose
  its lots: that is what makes bidding beat sitting out (#60,
  `docs/balance.md`). A fair-playing table should finish with most seats between
  250 and 600 coin and the winner around 500 to 800. A player who never
  bids finishes with 300 and should lose to anyone who reads the hints
  well. The M6 balance issues check these numbers with bot tables:
  `node tools/balance.ts --matches 200 --mix never,inspect,sets,ev`
  plays that many matches on simulated time, one bot strategy per seat
  (`regular` leaves a seat for the regulars), and prints winners by
  strategy, the median winner's coin, the coin spread and lots passed
  in. The Balance workflow runs it on main when content or logic
  changes.
- **Logbook pacing:** a regular player should find all 12 notes in
  about 15 to 25 matches (notes come only from Unmarked crates and the
  Quiet Crate).

## Multiplayer

- **Matches:** 4 to 8 seats, each in its own hall copy (R4). The quay
  is the one shared place where all players meet, chat and sign up.
- **Operations:** moderators list the running matches with
  `/auction-matches` and end a stuck one with `/auction-end <key>` (no
  Closing, no records, seats back to the quay); deploy, backups and
  restore are in docs/operations.md.
- **Capacity:** one server on two cores runs the twelve hall copies R4
  allows with 96 players, at a tick p99 of 14 to 22 ms, depending on
  the machine, and under 200 MB (docs/balance.md, Memory).
- **No parties, guilds, trade or PvP.** The modules are off. Friends
  sign at the same table to play together.
- **Information:** standings (R24), pads and drop-outs are public; an
  inspect result (R13) and a sealed bid (R29) are private to the seat.
- **Griefing:** nobody can block a booth (R14); idling on a signing
  pad is limited by the regulars rule and the 60 s countdown; a player
  who leaves or disconnects costs the table nothing (R30, R31).
- **Logging out mid-match:** the seat stays (R30) and the match goes
  on; if everyone human goes, the match ends.

## Maps

| Map | Floors | What it is | Instance policy | Connects to |
|-----|--------|------------|-----------------|-------------|
| `crate-night:hall` | 1 | The Customs Hall: stage, lot stand, rail of 8 booths, dock floor with 4 plinths and the Last Lot stand, pawn counter, collector's table, the door (a signing table in M1 and M2 only) | `shared` in M1 and M2; `perMatch` from M3 | The quay (the door, open only at Closing) |
| `crate-night:quay` | 1 | Gullet Quay: spawn point, two signing tables (16 pads), notice board with rules and best nights, the Customs House doors | `shared` | The hall (the auction module moves seated players in) |

## Modules

Engine modules on: inventory, shops, chat, particles and audio (five,
listed one by one rather than from the kit-rpg preset). Game-local
modules: `auction` (everything about matches, lots, bidding, selling
hooks and regulars) and `logbook` (records, notes, titles, best
nights). Settings are in `docs/engine-notes.md`.

## UI and controls

- **Movement:** arrows or WASD step; click-to-move works on the floor
  but players bid with single steps (up onto the pad, down off it).
- **Clock board** (HUD, top centre, wide and low so the lot stand stays
  in view from the booths): current lot number, hints, the price in
  large type, who is still in, what the round's twist does, and one line
  on what the player can do now: step on or back, where to sell, how the
  night ended and where they came (`modules/auction/guide.ts`).
- **Lot board** (panel, bottom right, clear of the stage): the round's 4 lots with hints, then
  each lot's result; the last 4 results stay visible, with the newest
  one's contents (all four's in the breaks and at Closing), and a lot you inspected
  shows your count. While the Quiet Crate is opened it lists every sealed bid.
- **Standings** (HUD, left): every seat's name, title, coin, lots won
  and booth, the player's own marked; out-of-lot seats greyed.
- **Hint card** (popup on clicking a crate in Preview, closed when the booths open) with the Inspect (key E)
  button and its 2 s progress ring.
- **Bid panel** (Last Lot only): a number field, plus and minus 5
  buttons (keys - and =), a Bid button (key B), the seat's coin and own
  bid, a 15 s timer.
- **Theme (M5):** auction-house paper. Every panel is a cream card with
  dark serif headings (`modules/auction/theme.ts`); the clock board is a
  brass frame with lamp-lit numerals; profit is green, loss red, a lot
  of +100 or more gold. The login and character screens are cream too. Checked at 1280 x 720 (`captures/theme.ts`): the
  game's panels do not overlap, and a center window draws above the chat
  and the HUD (`captures/windows.ts`).
- **Readability:** text on the cards has a contrast of 4.5 to 1 or more
  (`tests/theme.test.ts`) and is 12 px or larger. Colour never stands
  alone: profit has its sign, the lot on the clock and the player's own
  row are bold, a signing table's line says which side it is on. In a
  narrow or zoomed-in window the clock board moves beside or below the
  standings, never under them; a note found in a match fits between the clock
  board and the lot board and scrolls; and the lot board shrinks, or goes
  while no line of it fits, when the bag or a card is open above it
  (`modules/auction/layout.ts`). Nothing
  flashes or shakes.
- **Note reader** (popup when a note is found, at the side of the window
  away from the stage; in the middle when read from the Logbook) and the **Logbook**
  panel (`/logbook`, the L key, or the notice board): matches,
  wins, best night, best single lot, sets sold by name, the chosen
  title, and a button per note found that opens it again in the note
  reader.
- **Collector's panel** (M4): the four sets, which items the player
  holds, and a Sell Set button.
- **Escape** closes the open window that opened last, one per press, the bag
  and the shop included (the engine does this). If the sealed bid's window was
  closed, its keys (-, = and B) first open it again.
- **View:** a window at least 928 px wide shows 29 tiles or more across, so
  every booth sees the whole rail (`minTiles` in `flagstone.config.ts`). Names
  on the map are 12 px high. Every second booth's name stands a line higher, so
  that two 16-letter names side by side can both be read.
- **Engine panels:** the bag (I) for checking cargo; the shop window
  for the pawnbroker; chat, with the Hall tab (`/h`); the Sound window (O).
- **Commands:** `/leave`, `/logbook`, `/title <name>`, `/rules`.
  Each but `/title` has a button or key as well:
  Leave on the standings panel, L for the Logbook, R for the rules card.

## Out of scope

- Combat, health, levels, quests, skills and dialogue trees.
- Trading between players, gifting, teams.
- Any reward that carries coin or an edge from one match to the next.
- Custom private rooms with codes (a later idea, see Open questions).
- Touch and gamepad play.
- More than one hall layout at launch.

## Open questions

- Should a table be able to start with 2 humans and 2 regulars, or
  should regulars wait for 3 humans? Launch value: 2 (R3); revisit after
  the M6 playtests.
- Settled: the 300-coin stake is right for 8-seat tables too. In the M6
  balance runs the median winner there finished on 559 coin, inside the
  500 to 800 target, and the stake stayed at 300 (`docs/balance.md`).
- Private tables for friends (a code typed with `/table <code>`) are
  the most likely first post-launch feature.
