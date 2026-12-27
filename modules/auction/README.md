# auction

Crate Night's game-local module: signing and matches, lots and hints, the
clock auction, payment and reveal, selling and the no-transfer guards.
Rules are R1 to R36 in `docs/design.md`; content in `docs/content.md`.
Players sign at the two tables on Gullet Quay; every match plays in its
own copy of the hall (the `perMatch` instance policy, R4).

```ts
import { auction } from '#auction';

modules: [[auction, {}]]
```

## Config

Every time is in ms and counted in ticks by the server. Tests shorten them.

| Field | Default | Rule |
|-------|---------|------|
| `minSeats` | 4 | R2 |
| `maxSeats` | 8 | R1 |
| `stake` | 300 | R5 |
| `maxHalls` | 12 | R4 |
| `regularsAfterMs` | 60000 | R3 |
| `abandonMs` | 60000 | R30 |
| `countdownMs`, `fullCountdownMs` | 20000, 5000 | R2 |
| `gatheringMs` | 20000 | R6 |
| `rounds`, `lotsPerRound` | 5, 4 | R6, R8 |
| `previewMs` | 25000 | R6 |
| `callMs`, `stepMs` | 3000, 500 | R15, R16 |
| `revealMs` | 5000 | R22 |
| `sellBreakMs`, `lastCallMs`, `closingMs` | 40000, 40000, 15000 | R6 |
| `lastPreviewMs`, `sealedBidMs`, `lastRevealMs` | 20000, 15000, 8000 | R6, R28, R29 |
| `inspectMs` | 2000 | R13 |
| `clockSteps` | +2 under 60, +5 under 150, +10 | R16 |

## Content types

| Folder | What | Browser gets it? |
|--------|------|------------------|
| `crate_size` | Rolls, tare, opening price, sprite | yes |
| `origin` | A port's stencil and manifest | **no** (`serverOnlyContent`) |
| `lot_draw` | Origin and size weights, `maxPerRound` | **no** (`serverOnlyContent`) |
| `quiet_crate` | The Last Lot's crate: size, fixed weight hint, manifest (R28) | **no** (`serverOnlyContent`) |
| `lines` | A figure's lines, each with an optional cue; `inOrder` says them from the first | yes |
| `regular` | A house regular: name, figure sprite, strategy (`steady`, `nose`, `gambler`, `miser`), lines, seating order (R3, R32) | yes |
| `banter` | The auctioneer's lines for one cue | yes |
| `strongbox_table` | The locked strongbox's payouts by weight (R36) | **no** (`serverOnlyContent`) |
| `twist` | A round twist: name, effect (`fast_clock`, `open_lid`, `damp_hold`, `customs_duty`), Vole's line (R35) | yes |
| `set` | A collector's set: name, one of each of its items, bonus (R34); its items carry the set's id as a tag | yes |

## Placed entity types

- `figure` `{ name, sprite, animation?, lines? }`: a standing person.
- `plinth_crate` `{ lot }`: where lot 1 to 4 stands during a Preview.
- `last_lot_stand` `{}`: where the Quiet Crate stands during the Last Lot's Preview.
- `stage_crate` `{}`: the lot stand.

## Intents and events

- `auction:talk` `{ entity }`: click a figure for a line.
- `auction:inspect` `{ entity }`: lean in to a plinth crate in a Preview
  (R13). Refusals: `not_in_preview`, `not_seated`, `not_a_crate`,
  `too_far`, `already_inspected`, `already_inspecting`. Everyone in the
  hall gets `auction:inspecting` `{ name, crate, round, lot }`; after
  `inspectMs` standing still, the inspector alone gets `auction:inspect`
  `{ round, lot, items }`. The hint card's Inspect button, or E, sends it.
- `auction:bid` `{ amount }`: set or change the seat's sealed bid in the
  Last Lot (R29). Refusals: `not_bidding`, `not_seated`, `below_opening`,
  `over_coin`. The bidder alone gets `auction:your_bid` `{ amount }`; the
  Last Lot's `auction:reveal` carries `bids`, every bid, highest first.
  The bid panel has a number field, -5 and +5 and Bid (keys -, = and B).
- `auction:sell_set` `{ set }`: sell a whole set to the collector (R34),
  standing on a `collector` tile in a Sell break or Last Call. One of each
  of its items goes, and the seat gets their values plus the bonus.
  Refusals: `not_seated`, `collector_closed`, `not_at_table`,
  `no_such_set`, `set_incomplete`. A seat on a collector tile in a
  selling phase gets `auction:collector` `{ open: true, sets }` (every
  set with the items it holds) whenever that changes, and
  `{ open: false }` when it steps off or the phase ends. On arrival
  Oyelaran names the closest set and what it lacks.

## Matches and hall copies

- The quay's pads are tagged `sign` and `table_a` or `table_b`. When a
  table's countdown ends the module creates the hall copy `match-<n>`,
  seats the players (stake, empty bag) and moves them in at the
  gathering spot, each in the column of its own booth over two rows, so
  no two names overlap; the Gathering starts on the copy's first tick.
- The instance policy `perMatch` (set on the hall's `map.json`) answers a
  seated character with its match's key and anyone else with no copy, so
  a portal or teleport into the hall fails and a login goes to the quay.
- While `maxHalls` matches run a table's countdown holds at its end and
  `auction:table` says `full` ("The hall is full: next table in a
  moment"). After Closing the seats go back to the quay beside their
  table and the copy is released once empty.
- `auction:table` `{ table, signed, pads, startsAt, full }` goes to the
  players on the quay. A player arriving in a hall copy mid-match gets
  the phase, the round's lots, the clock and the standings.

## Server API (`ctx.use('auction')`)

`table(name = 'A')`, `match(key?)` (default: the match started last),
`matches()`, `result(key?)`, `guide(origin, size)`, `lots(key?)` (with
contents: server side only).

## Regulars

`regulars.ts` holds the strategies (a lot's guide from its hints, each
strategy's ceiling, whether it enters); `regulars-part.ts` plays the
regular seats of a match from the lot's hints alone: in at the Call,
out once the next price would pass the ceiling, a sealed bid in the
Last Lot, everything sold at each Sell break and Last Call. A regular's
seat entity is a purse (name, bag, coin); its figure is moved
between its pad and back tile. Short tables (2 or 3 signed for `regularsAfterMs`)
take regulars in seating order up to `minSeats`; `auction:table` lists
them as `regulars`.

## Booth colours

In the hall a seat's player wears `crate-night:character_booth_<n>`, the
player character in its booth's colour; everywhere else it wears the
config's player sprite. The module sets it each time a character enters
the world or arrives on a map, because the engine saves a character's
sprite: whatever a save holds is corrected at login. Regulars keep their
own figures.

## Disconnects (R30)

A seat is its player's character: logging back in during the match
(the `perMatch` policy still answers the copy) gives the seat the new
entity, placed in its booth or outside it as the phase needs, and
sends the match's state. While away the seat shows the coin it left
with and is out of every lot whose Call ends. With no human seat
connected for `abandonMs` the match ends at once (`aborted`, no
Closing, no records).

## Leaving (R31)

The player command `/leave` (`auction-leave` in full; also the
standings panel's Leave button) sends a seated player to the quay beside
their table. The button asks for a second click, which counts only after
a short pause (`confirm.ts`), so a double click does not leave. The seat
stays in the standings (`away: 'left'`) with the coin it had, out of
every remaining lot and the Last Lot; the policy no longer lets that
character into the copy.

## Round twists (R35)

Rounds 3 to 5 each draw a `twist` (never the same twice in a match);
`auction:phase` carries its name and `match().twist` its ID. Fast Clock
steps every 350 ms; Open Lid adds `peek` (an item's name drawn from the
contents) to each lot's hints; Damp Hold makes every smell `damp`;
Customs Duty makes the winner pay the price plus a tenth rounded up, and
R18 (out of coin) counts the duty. A Customs Duty Reveal carries `duty`,
and its profit counts it.

## The locked strongbox (R36)

`crate-night:locked_strongbox` has `onUse: crate-night:use_strongbox`
(`scripts/strongbox.ts`) and `consume: false`: the script calls
`openStrongbox(player)`, which refuses outside a Sell break or Last Call
of the player's match (the box stays, with a system line saying so) and
otherwise takes the box and pays a roll of `strongbox_table`. The price
guide counts a strongbox at the table's average payout (66); the
pawnbroker pays nothing for it.
