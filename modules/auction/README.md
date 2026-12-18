# auction

Crate Night's game-local module: signing and matches, lots and hints, the
clock auction, payment and reveal, selling and the no-transfer guards.
Rules are R1 to R27 in `docs/design.md`; content in `docs/content.md`.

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
| `clockSteps` | +2 under 60, +5 under 150, +10 | R16 |

## Content types

| Folder | What | Browser gets it? |
|--------|------|------------------|
| `crate_size` | Rolls, tare, opening price, sprite | yes |
| `origin` | A port's stencil and manifest | **no** (`serverOnlyContent`) |
| `lot_draw` | Origin and size weights, `maxPerRound` | **no** (`serverOnlyContent`) |
| `lines` | A figure's lines, each with an optional cue | yes |
| `banter` | The auctioneer's lines for one cue | yes |

## Placed entity types

- `figure` `{ name, sprite, animation?, lines? }`: a standing person.
- `plinth_crate` `{ lot }`: where lot 1 to 4 stands during a Preview.
- `stage_crate` `{}`: the lot stand.
