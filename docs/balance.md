# Balance and load report (M6, #60, #61)

First run on 19 December 2026 on engine 1.2.0. The repeat on 1.3.0 is at
the end, under "Repeat on engine 1.3.0".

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

## Repeat on engine 1.3.0 (25 December 2026)

The same runs on the current game, with engine 1.3.0 in place of 1.2.0.
The balance has not moved beyond normal variation, no value was
retuned, and the load test still meets its 50 ms target.

### Balance

| Table | December (1.2.0) | Now (1.3.0) |
|---|---|---|
| 4 seats, seeds 1 to 400 | winner 686, never-bid loses 96%, `ev` wins 39% | identical |
| 6 seats, seeds 1 to 100 | winner 574, never-bid loses 94% | identical |
| 4 seats with 2 regulars, seeds 1 to 100 | winner 569, regulars win 49% | identical |
| 8 seats, seeds 1 to 100 | winner 559, never-bid loses 94% | winner 600, never-bid loses 96% |

"Identical" means every number in the tables above came out the same.
`ev` wins 41% of seeds 1 to 200 alone and 38% of seeds 201 to 400, so
judge the 40% target on all 400.

The 8-seat table now:

100 matches. Median winner's coin 600; median spread 482; every seat's
coin from 119 (10th percentile) to 511 (90th). Lots passed in: 0 of
2100. Sets sold: 5, for 2130 coin.

| Strategy | Matches won, December | Now | Average coin, December | Now | Change, with its standard error |
|---|---:|---:|---:|---:|---:|
| ev | 23 | 26 | 341 | 362 | +21 ± 15 |
| sets | 18 | 20 | 318 | 329 | +11 ± 18 |
| inspect | 24 | 19 | 329 | 316 | -14 ± 17 |
| ev90 | 14 | 13 | 301 | 304 | +3 ± 8 |
| inspect90 | 16 | 16 | 284 | 303 | +19 ± 14 |
| never | 6 | 4 | 300 | 300 | 0 |
| fixed40 | 6 | 4 | 300 | 300 | 0 |
| cautious | 7 | 6 | 292 | 299 | +7 ± 5 |

- **Cause:** the arrival spots from #145, not the engine or the
  regulars' movement (#146). Engine 1.3.0 without #145 gives December's
  8-seat table exactly. With #145, 29 of the 100 matches end differently.
  In round 1 only one of the two inspecting bots gets its inspect in, and
  the new spots often change which one. In the 16 seeds checked, every
  match that changed had that swap.
- **Size:** no change is as large as two standard errors. The median
  winner's 95% range is 507 to 611 for December's matches and 539 to 630
  now, so the two overlap.

### Load

The same command and settings as in December (96 bots, 20 minutes, server
on two cores of a 4-core container; Node 24.24, Intel Xeon at 2.80 GHz).
December's processor and Node version were not recorded, so December's
code on 1.2.0 was run again on the same machine.

| Run | Tick p50 with 12 matches | Highest p99 | Slowest tick | Memory | Seats taken | Errors |
|---|---:|---:|---:|---:|---:|---:|
| 1.2.0, December | about 7.7 ms | 14.3 ms | 30.8 ms | 258 MB | 124 | 0 |
| 1.2.0, now | 8.4 ms | 19.8 ms | 67.5 ms | 460 MB | 127 | 0 |
| 1.3.0, now | 13.9 ms | 22.4 ms | 53.2 ms | 467 MB | 135 | 0 |

The slowest ticks came in the first half minute, while the bots logged in.

- **Ticks: no sign that the engine is slower.** The two 20-minute runs came one
  after the other, and the machine's speed drifts: in a second 1.2.0 run
  the p50 at minute 5 was 6.8 ms, against 4.5 ms in the first. So the
  versions were also run at the same time, 48 bots each for 5 minutes on
  a core each, then with the cores swapped (up to 6 matches):

  | Mean of the samples | p50 | p95 | p99 | Highest memory |
  |---|---:|---:|---:|---:|
  | First pair, 1.2.0 | 2.00 ms | 3.95 ms | 6.50 ms | 297 MB |
  | First pair, 1.3.0 | 2.01 ms | 4.03 ms | 6.58 ms | 296 MB |
  | Cores swapped, 1.2.0 | 2.05 ms | 3.87 ms | 6.49 ms | 297 MB |
  | Cores swapped, 1.3.0 | 2.02 ms | 3.78 ms | 6.44 ms | 303 MB |

  December's code on 1.2.0 beside the current game on 1.3.0 (one pair)
  gave p50 1.94 and 2.03 ms, and p99 6.46 and 6.43 ms. The gap in
  the 20-minute runs was already there at 4 and 6 matches, where these
  pairs show none, so it came from the machine. Seven to twelve
  matches are under "Ticks at 7 to 12 matches" below.
- **Memory:** both readings include the browser client being built in the
  dev server's own process, which the production server never does. See
  "Memory" below: production stays well under the 400 MB target.

| Minute | Matches, 1.2.0 | 1.3.0 | p50 ms, 1.2.0 | 1.3.0 | p99 ms, 1.2.0 | 1.3.0 | Max ms, 1.2.0 | 1.3.0 | Memory MB, 1.2.0 | 1.3.0 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 2 | 2 | 4.187 | 4.003 | 13.547 | 13.524 | 25.758 | 30.349 | 353 | 371 |
| 2 | 2 | 2 | 3.131 | 3.587 | 5.95 | 6.382 | 10.913 | 9.94 | 434 | 444 |
| 3.1 | 4 | 4 | 3.487 | 5.626 | 11.658 | 11.48 | 33.578 | 16.231 | 440 | 448 |
| 4.1 | 4 | 4 | 4.179 | 5.621 | 6.939 | 8.075 | 9.473 | 13.966 | 441 | 449 |
| 5.1 | 6 | 6 | 4.491 | 6.988 | 10.178 | 11.387 | 21.347 | 20.764 | 442 | 451 |
| 6.2 | 7 | 6 | 4.277 | 7.141 | 7.974 | 10.375 | 9.592 | 12.978 | 442 | 451 |
| 7.2 | 9 | 8 | 5.606 | 8.335 | 11.173 | 13.209 | 13.615 | 24.858 | 447 | 452 |
| 8.2 | 10 | 8 | 6.08 | 9.072 | 12.202 | 12.996 | 18.841 | 22.48 | 448 | 453 |
| 9.2 | 12 | 10 | 7.48 | 10.784 | 14.4 | 15.712 | 27.035 | 28.007 | 448 | 456 |
| 10.3 | 12 | 10 | 8.063 | 11.278 | 15.532 | 16.451 | 26.839 | 18.7 | 448 | 456 |
| 11.3 | 12 | 12 | 9.374 | 12.175 | 17.33 | 18.35 | 29.051 | 28.411 | 458 | 461 |
| 12.3 | 12 | 12 | 8.124 | 14.916 | 15.833 | 19.68 | 19.633 | 27.825 | 458 | 461 |
| 13.4 | 12 | 12 | 8.275 | 14.411 | 18.301 | 21.683 | 26.327 | 32.615 | 458 | 463 |
| 14.4 | 12 | 12 | 8.601 | 15.29 | 19.1 | 21.746 | 25.933 | 36.324 | 459 | 463 |
| 15.4 | 12 | 12 | 8.359 | 12.949 | 18.831 | 20.536 | 35.691 | 24.751 | 460 | 467 |
| 16.4 | 12 | 12 | 8.451 | 14.813 | 16.281 | 21.388 | 22.853 | 26.196 | 460 | 467 |
| 17.5 | 12 | 12 | 7.864 | 12.199 | 16.911 | 18.289 | 23.675 | 25.631 | 460 | 467 |
| 18.5 | 12 | 12 | 7.132 | 14.702 | 15.105 | 21.23 | 20.323 | 28.211 | 460 | 467 |
| 19.5 | 12 | 12 | 8.427 | 12.425 | 16.267 | 19.855 | 24.165 | 31.429 | 460 | 467 |
| 20 | 12 | 12 | 12.35 | 12.836 | 19.026 | 17.997 | 29.43 | 27.055 | 460 | 467 |

### Ticks at 7 to 12 matches

Engine 1.2.0 and 1.3.0 with the same game code (the commits before and
after #142), run at the same time: production server (`flagstone start`),
Node 26.14, 96 bots each, one core per server, 14 minutes. Then again
with the cores swapped. No bot errors.

| | 1.2.0 | 1.3.0 |
|---|---:|---:|
| 12 matches: p50 | 8.35 ms | 8.08 ms |
| 12 matches: p95 | 13.40 ms | 13.11 ms |
| 12 matches: p99 | 16.64 ms | 16.62 ms |
| 7 to 11 matches: p50 per running match, first run | 0.77 ms | 0.75 ms |
| 7 to 11 matches: p50 per running match, cores swapped | 0.65 ms | 0.65 ms |
| Highest p99 at 7 or more matches | 20.1 ms | 19.5 ms |

The first three rows are means of the 14 samples in which both servers
ran 12 matches. From 7 to 11 the 1.3.0 server happened to run one or two
matches more at the same minute, so that row is divided by the matches
running.

**Result:** 1.3.0 is not slower at 7 to 12 matches. The 13.9 ms against
8.4 ms in the 20-minute runs came from the machine.

### Memory

Peak and held memory (after the bots leave) on Node 26.14 and engine
1.3.0, without and with `MALLOC_MMAP_THRESHOLD_=1048576`:

| Server, with 96 bots | Peak | Held | Peak with it | Held with it |
|---|---:|---:|---:|---:|
| Production, 12 matches | 257 MB | 258 MB | 183 MB | 177 MB |
| Production, 2 matches (1.5 minutes) | 242 MB | 206 MB | 168 MB | 130 MB |
| Dev, client already built, 2 matches | 246 MB | 246 MB | 179 MB | 169 MB |
| Dev, first start, 2 matches | 434 MB | 281 MB | 362 MB | 227 MB |

Each cell is one run; 1.2.0 in production at 12 matches gave 258 and
259 MB without the setting, 186 and 185 MB with it.

- **What used the extra memory:** the first `flagstone dev` in a checkout
  builds the browser client in the server's process and stands at about
  370 MB before anyone joins. Later starts reuse the build and stand at
  130 MB. The 460 and 467 MB runs were first starts. December's 246 MB at
  minute 1 is what a later start gives now, so its client was most likely
  built already.
- **What the setting saves:** each login hashes its password in a 16 MB
  buffer, and the system's allocator keeps some of those after they are
  freed. With the setting they go straight back, about 75 MB less. The
  Dockerfile and `deploy/crate-night.service` now set it.
- `tools/load.ts` now starts the server twice and measures the second
  start, with the setting, so it no longer counts the client build (170 MB
  at minute 2).

**Server size: 2 GB is recommended.** The running game needs under
200 MB, so 1 GB is enough to play on. But an update builds on the same
host while the old version still runs, and that build peaks at about
500 MB (`npm ci` at 440 MB). With the game, the system, Docker and Caddy
(not measured; about 300 MB assumed) that comes to about 1 GB, with
nothing to spare.
