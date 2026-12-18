# auction

Crate Night's game-local module: signing and matches, lots and hints, the
clock auction, payment and reveal, selling and the no-transfer guards.
Rules are R1 to R29 and R33 in `docs/design.md`; content in `docs/content.md`.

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
| `lines` | A figure's lines, each with an optional cue | yes |
| `banter` | The auctioneer's lines for one cue | yes |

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
