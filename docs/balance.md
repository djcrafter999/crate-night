# Balance report (M6, #60)

The economy was tuned with the balance runner (`node tools/balance.ts`,
#59): bot matches on simulated time, with the shipped match timings,
twists, sets, strongboxes and the Quiet Crate. The bots:

| Strategy | Plays |
|---|---|
| `never` | Never steps onto its pad and never bids. |
| `ev` | Stays in up to the crate's expected value from its stencil and size (the price guide). |
| `ev90`, `cautious` | The same at 0.9 and 0.8 of the guide. |
| `inspect`, `inspect90` | `ev` (or 0.9) that inspects one crate each Preview: a high item count raises its ceiling by a fifth, a low one lowers it by a tenth. |
| `sets` | The set chaser: `ev` that works on the set it holds most of. From two pieces it keeps that set's pieces at Sell breaks, pays more for crates from ports that ship a piece it lacks, and sells the set at Last Call. |
| `fixed40` | Stays in up to 40 coin on every lot. |
| `regular` | A seat left for the regulars (R3), who play their own strategies. |

## Targets (docs/design.md, Progression and economy)

| Target | Before | After |
|---|---|---|
| Median winner's coin between 500 and 800 | 405 | 686 (4 seats), 574 (6), 559 (8) |
| The never-bid bot loses at least 90% of matches | loses 85% | loses 96% (4 seats), 94% (6), 94% (8) |
| No strategy wins over 40% of 4-seat matches | ev 32% | ev 39% |
| Set chasers within 15% of the expected-value bot | 3% below | 9% below (393 against 430) |

"Before" is 200 four-seat matches on the M5 economy (#59's first run).

## What changed

- **Cargo values x1.8.** Every item's value, rounded to whole coin; the
  stake stays 300. A crate is now worth about 150 on average, so the
  stake buys about two crates and every seat has to pick its lots.
  Before, with crates at about 90, a seat could afford nearly every lot,
  so equally informed bidders pushed each price up to the crate's value
  and nobody made money: sitting out won 15% of matches. The opening
  prices (10 and 20) and the clock steps did not change.
- **Strongbox payouts x1.8:** 0, 70, 220 or 540 (average 119).
- **Set bonuses x2.7:** Captain's Cabin 400, Dinner Service 330,
  Cabinet of Curiosities 270, Spice Rack 210. A set now pays 426 to 760.
  Sets stay rare: about one night in twenty sells one.

docs/content.md has every new value. The tests that check the content
tables were updated with it.

## Results

### 4 seats: never, inspect, sets, ev (seeds 1 to 400)

400 matches. Median winner's coin 686; median spread (top minus bottom) 508; every seat's coin from 101 (10th percentile) to 770 (90th). Lots passed in: 1 of 8400 (0%). Sets sold: 21, for 9876 coin.

| Strategy | Seats | Matches won | Win rate | Average coin | Median coin |
|---|---:|---:|---:|---:|---:|
| ev | 400 | 157 | 39% | 430 | 344 |
| sets | 400 | 114 | 28% | 393 | 303 |
| inspect | 400 | 114 | 28% | 385 | 302 |
| never | 400 | 15 | 4% | 300 | 300 |

### 6 seats: never, inspect, sets, ev, cautious, fixed40 (seeds 1 to 100)

100 matches. Median winner's coin 574; median spread (top minus bottom) 475; every seat's coin from 90 (10th percentile) to 556 (90th). Lots passed in: 0 of 2100 (0%). Sets sold: 9, for 4434 coin.

| Strategy | Seats | Matches won | Win rate | Average coin | Median coin |
|---|---:|---:|---:|---:|---:|
| sets | 100 | 28 | 28% | 386 | 319 |
| ev | 100 | 30 | 30% | 333 | 237 |
| cautious | 100 | 21 | 21% | 328 | 300 |
| inspect | 100 | 16 | 16% | 304 | 269 |
| never | 100 | 6 | 6% | 300 | 300 |
| fixed40 | 100 | 6 | 6% | 300 | 300 |

### 8 seats: never, inspect, sets, ev, cautious, fixed40, ev90, inspect90 (seeds 1 to 100)

100 matches. Median winner's coin 559; median spread (top minus bottom) 456; every seat's coin from 108 (10th percentile) to 472 (90th). Lots passed in: 0 of 2100 (0%). Sets sold: 5, for 2542 coin.

| Strategy | Seats | Matches won | Win rate | Average coin | Median coin |
|---|---:|---:|---:|---:|---:|
| ev | 100 | 23 | 23% | 341 | 260 |
| inspect | 100 | 24 | 24% | 329 | 269 |
| sets | 100 | 18 | 18% | 318 | 258 |
| ev90 | 100 | 14 | 14% | 301 | 300 |
| never | 100 | 6 | 6% | 300 | 300 |
| fixed40 | 100 | 6 | 6% | 300 | 300 |
| cautious | 100 | 7 | 7% | 292 | 300 |
| inspect90 | 100 | 16 | 16% | 284 | 300 |

### 4 seats with 2 regulars: ev, inspect, regular, regular (seeds 1 to 100)

100 matches. Median winner's coin 569; median spread (top minus bottom) 442; every seat's coin from 89 (10th percentile) to 692 (90th). Lots passed in: 0 of 2100 (0%). Sets sold: 0, for 0 coin.

| Strategy | Seats | Matches won | Win rate | Average coin | Median coin |
|---|---:|---:|---:|---:|---:|
| ev | 100 | 30 | 30% | 378 | 298 |
| regular | 200 | 49 | 49% | 371 | 311 |
| inspect | 100 | 21 | 21% | 273 | 226 |

Two regulars together win about half of their matches: about one match
in four each, like the bots.

## Notes

- No lot was passed in: the opening prices are well under every crate's
  value. Raising them is the lever if lots should sometimes go unsold.
- A non-bidder still wins about one night in twenty-five: the nights
  when every bidder's crates disappoint, often a Quiet Crate bought for
  everything and holding only the customs seal (#83).
- 8-seat tables share the same 21 lots between twice the seats, so
  their winners finish lower (559) but still in the target range.
- Reproduce any table: `node tools/balance.ts --matches 200 --mix
  never,inspect,sets,ev` (add `--seed 201` for the second 200).
