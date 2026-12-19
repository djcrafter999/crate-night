# Balance and load report (M6, #60, #61)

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

## Load (#61)

`node tools/load.ts --bots 96 --minutes 20` starts the dev server
(in-memory database, no file watching) pinned to two CPU cores with
`taskset`, connects 96 bots over real WebSockets, and samples the
server's tick times (`flagstone inspect ticks`), its resident memory
and the hall copies every 30 seconds. Each bot signs at a quay table,
steps onto its pad for every lot and off once the price passes a
ceiling it picked, places some sealed bids, chats now and then, and
signs again after Closing. The bots ran in a separate process on the
other two cores of a 4-core container.

**Result:** tick p99 stayed at or under 14.333 ms (the budget is
50 ms at 20 ticks a second; the slowest single tick was
30.809 ms, while the 96 bots logged in) and memory stayed at or
under 258 MB (target 400). Twelve matches ran at once from
minute 11 to the end, the most R4 allows (twice 11, between one match's
Closing and the next one's start); the other bots waited on the quay. 96 bots took 124 seats in the 20 minutes, with no errors.

| Minute | Matches | Players | Tick p50 ms | p95 | p99 | Max | Memory MB |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 2 | 96 | 2.634 | 6.245 | 8.383 | 18.111 | 246 |
| 2 | 2 | 96 | 2.68 | 4.219 | 5.797 | 7.398 | 247 |
| 3.1 | 4 | 96 | 3.292 | 6.485 | 8.792 | 20.798 | 252 |
| 4.1 | 4 | 96 | 3.48 | 5.176 | 6.857 | 11.747 | 252 |
| 5.1 | 6 | 96 | 4.512 | 7.406 | 9.136 | 16.089 | 254 |
| 6.1 | 7 | 96 | 4.522 | 6.451 | 7.965 | 13.231 | 255 |
| 7.1 | 9 | 96 | 5.984 | 9.129 | 11.169 | 18.136 | 256 |
| 8.2 | 9 | 96 | 5.788 | 7.845 | 9.043 | 12.149 | 256 |
| 9.2 | 11 | 96 | 6.529 | 9.587 | 12.143 | 19.295 | 257 |
| 10.2 | 11 | 96 | 7.52 | 11.071 | 13.142 | 15.901 | 257 |
| 11.2 | 12 | 96 | 7.33 | 9.748 | 12.435 | 21.694 | 257 |
| 12.3 | 12 | 96 | 7.739 | 10.446 | 12.224 | 17.487 | 257 |
| 13.3 | 12 | 96 | 8.339 | 11.421 | 13.604 | 20.519 | 257 |
| 14.3 | 12 | 96 | 8.203 | 11.552 | 14.146 | 22.882 | 258 |
| 15.3 | 12 | 96 | 7.559 | 10.641 | 12.452 | 16.963 | 258 |
| 16.3 | 12 | 96 | 8.006 | 11.062 | 12.877 | 16.784 | 258 |
| 17.4 | 12 | 96 | 7.671 | 10.937 | 13.666 | 20.745 | 258 |
| 18.4 | 12 | 96 | 7.695 | 10.677 | 12.664 | 27.814 | 258 |
| 19.4 | 12 | 96 | 7.751 | 10.815 | 13.506 | 16.923 | 258 |
| 20.4 | 12 | 96 | 7.117 | 9.56 | 10.992 | 15.842 | 258 |
