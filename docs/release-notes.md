# Crate Night 1.0

## What it is

Crate Night is a 15-to-20-minute auction party game for 4 to 8 players,
played in the browser. Once a month the Brackwater Customs House sells
off unclaimed cargo, and you are on the floor with 300 coin. Every crate
comes with three honest hints: an exact weight, a smell and a port
stencil. Bid by standing on the pad in your booth while the price climbs;
step back to drop out. The last one standing wins the crate, it cracks
open on stage in front of everyone, and the room finds out who paid 90
for mouldy dates and who took a gold bar for 40. Most coin at closing
time wins the night.

Up to 12 matches run at once, each in its own copy of the Customs Hall.
Two or three players can start a table: the regulars, Old Pell, Nan Rook,
Lucky Sal and Brother Tobias, fill the empty seats.

## How to play

- **Sign:** walk onto a blue or orange pad by the tables on the quay.
  Four to eight seats make a night; with two or three players the house
  fills the rest. Every seat gets 300 coin.
- **Read:** click a crate for its card: exact weight, strongest smell,
  port. In the Preview, stand beside one and press E to count what is
  inside, once a round.
- **Bid:** when a lot is called, step up (W) onto the gold pad in front
  of your booth. The price climbs; step back and you are out.
- **Sell:** between rounds and at Last Call, Penhallow's pawn counter
  pays full value. Madame Oyelaran buys whole sets for a bonus. Locked
  strongboxes pay from 0 to 540 when you open them.
- **Win:** the Quiet Crate goes for one sealed bid each (B to bid). Most
  coin at closing time wins. R shows the rules, L your logbook.

Five rounds of four lots, with a twist in rounds 3 to 5 (Fast Clock, Open
Lid, Damp Hold, Customs Duty), then the Quiet Crate.

## What lasts between nights

Your logbook keeps your matches, wins, best night, best lot, the sets you
sold and Captain Ada Quill's twelve letters, found one by one in Unmarked
crates and the Quiet Crate. Five titles to earn and show beside your
name: Regular, Sharp Eye, Collector, Archivist and Auctioneer's
Favourite. The notice board on the quay keeps the house's ten best
nights. Find all twelve letters and win the Marigold's ledger to hear how
the story ends.

## Credits

Made with the [Flagstone](https://github.com/djcrafter999/flagstone-engine)
engine (MIT). Every tile, figure, crate and item icon was drawn in code,
and every sound and both music tracks were synthesised in code, all in
this repository and under its MIT license. `CREDITS.md` lists each file,
and the Credits button on the rules card shows the same list in game.

## Numbers

Tuned with bot tables over 400 matches: the median winner finishes on
about 690 coin, and a player who never bids loses 96% of nights
(`docs/balance.md`). One server on two cores runs all 12 matches at a
tick p99 of 14 to 22 ms, depending on the machine (`docs/balance.md`, Load).
