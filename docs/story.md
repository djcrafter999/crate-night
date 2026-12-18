# Crate Night: story

Crate Night is a party game first, so its story is small and stays out
of the way: a setting with a voice, a handful of characters who talk in
one-liners, and a mystery told through twelve crate notes found one at a
time in winning crates. Nobody has to read a word of it to play. The
game project writes the actual lines from these beats.

## Premise

Brackwater is a cramped harbour town where the tide smells of tar and
herring. On the last night of every month the Customs House on Gullet
Quay sells off whatever nobody came to claim: crates with smudged
stencils, trunks from ships that never paid their dues, sacks from
merchants who went bust. Anyone with coin can bid. The auctioneer,
Augustin Vole, has run the sale for thirty years and treats it as
theatre. Lately there is a rumour on the quay: one crate a night holds
something the harbour wants kept quiet, and it always goes last.

## World

- **Setting:** Brackwater, a fictional northern harbour town in an age
  of sail and oil lamps; the whole game happens on Gullet Quay and in
  the Customs Hall beside it, on one long evening.
- **History:**
  - The Customs House seizes any cargo left unclaimed for a year and
    sells it at the monthly Crate Night.
  - Six ports ship through Brackwater, each with its own stencil:
    Northfold (timber and furs), Saffra (spice), Kettlemouth (iron and
    foundry goods), Lisle (glass, silk and scent), Gullrock (fish and
    salvage). Crates with the stencil scraped off are "Unmarked".
  - Three years ago the merchant ship Marigold, Captain Ada Quill,
    was reported lost off the Gullrock reefs with all her cargo.
  - Since then Marigold cargo has been turning up in the unclaimed
    pile, under other ports' stencils or none.
  - Customs Inspector Corwin Harrow took charge of the unclaimed store
    the same year.
- **Factions:** there are no hostile factions and the npc module is
  off. The people of the hall fall into three groups: the House (Vole,
  Penhallow, Harrow: they run the sale), the Regulars (four old
  bidders the House seats when a table is short) and the Bidders (the
  players).
- **Places:**
  - **Gullet Quay** (map `crate-night:quay`): where players arrive and
    sign up. Lamps, bollards, stacked crates, the notice board, the
    tall Customs House doors.
  - **The Customs Hall** (map `crate-night:hall`): a long brick hall.
    The stage and Vole's lectern at the north end, the rail of eight
    bidding booths across the middle, the dock floor with four plinths
    for the night's crates, Penhallow's pawn counter on the east wall
    and, from M4, Madame Oyelaran's collector's table on the west wall.

## Tone and voice

Loud, warm and comedic, like a good auctioneer working a room. Nobody
is cruel; everybody is a little ridiculous. Vole talks in grand
flourishes and auction patter; Penhallow is flat and exact; the
regulars grumble. The notes are the one quiet voice in the game: Ada
Quill's letters are plain, dry and a little sad. Names are old-fashioned
and salty. Coin is always "coin", never gold.

- Vole, opening a lot: "Lot three! Large crate, Saffra stencil, forty-one
  kilograms, and it smells like Christmas in a pepper mill. Who'll start
  me at twenty?"
- Vole, after a disaster: "Ninety coin for two bricks and a boot. The
  House thanks you for your generosity."
- Ada Quill, note 1: "If you are reading this, the Marigold did not
  come home, and somebody sold you my laundry."

## Characters

| Character | Role | Where | Wants | Sample line |
|-----------|------|-------|-------|-------------|
| Augustin Vole | Auctioneer, the voice of the game | Lectern on the stage (`crate-night:fig_vole`) | A full room and a good show | "Going once, going twice, and gone to the person in booth four who will regret this!" |
| Gus Penhallow | Pawnbroker | Pawn counter, east wall (`crate-night:fig_penhallow`) | Fair dealing, exactly | "I pay what it's worth. Not a copper more. Not a copper less." |
| Madame Ines Oyelaran | Collector of sets (M4) | Collector's table, west wall (`crate-night:fig_oyelaran`) | Complete sets, never singles | "One teacup is clutter. Four is a service." |
| Inspector Corwin Harrow | Customs inspector, quiet villain of the notes | Gallery beside the stage (`crate-night:fig_harrow`) | The Quiet Crate sold to the right man and forgotten | "Nothing in that crate concerns the Crown. Bid if you like." |
| Minnow | Dock child who explains the rules | By the notice board on the quay (`crate-night:fig_minnow`) | Tips | "Stand on the pad to bid, step back to quit. That's it. That's the whole trick." |
| Old Pell | Regular: the Steady | A booth, when seated (`crate-night:reg_pell`) | A fair price, nothing more | "Not at that money." |
| Nan Rook | Regular: the Nose | A booth, when seated (`crate-night:reg_rook`) | Anything that smells of spice | "I can smell saffron through oak, dearie." |
| Lucky Sal | Regular: the Gambler | A booth, when seated (`crate-night:reg_sal`) | The thrill | "Feeling lucky! Feeling very, very lucky!" |
| Brother Tobias | Regular: the Miser | A booth, when seated (`crate-night:reg_tobias`) | A bargain or nothing | "Ten coin. My final offer. Also my first." |
| Captain Ada Quill | Master of the lost Marigold, heard only in notes | Crate notes 1-12 | That someone finds her ledger | "Harrow counted every crate twice. Honest men count once." |

## Plot

The plot is told only through the twelve crate notes (R37 in
`docs/design.md`), which a character finds in order, one per note won,
across many matches, plus the House's lines around the Quiet Crate.
Players at the same table may be at different points of the story.

### Prologue: The Monthly Sale (milestone M2)

The hall, the House and the Quiet Crate. Vole introduces every Last Lot
as "the crate the harbour wants kept quiet"; Harrow says one line from
the gallery at each Last Lot Preview ("Nothing in that crate concerns
the Crown"). The Marigold's figurehead and ledger can turn up in the
Quiet Crate, but with no notes yet they are just expensive cargo. Ends:
the player knows the rumour and the names.

### Act 1: Unclaimed (milestone M4, notes 1 to 4)

Ada Quill's letters from the Marigold's last voyage: a good cargo, a
nervous crew, a stop at Brackwater where Inspector Harrow came aboard
"to count the crates" and counted them twice. Note 4 ends with the
Marigold leaving port early in fog. The player learns that the
Marigold was in Brackwater after she was supposed to be lost.

### Act 2: False Stencils (milestone M4, notes 5 to 8)

Quill realises her cargo has been relabelled: Saffra pepper in
Kettlemouth crates, Lisle glass under no stencil. She keeps a second
ledger of every crate's true origin and who paid Harrow to look away.
Note 8: she hides the ledger "where nobody will look: in the
unclaimed pile, where it will be counted and forgotten". The player
learns that the Quiet Crate is Harrow's way of selling off whatever
might hold the ledger, to his own man, every month.

### Act 3: Closing Time (milestone M5, notes 9 to 12, and the ending)

The last letters, written ashore after the Marigold was scuttled on
Harrow's orders. Quill describes the ledger (a tarred oilcloth book in
a ballast crate, "heavy and dull, as all honest things are") and asks
whoever reads this to put it in front of the whole hall. Note 12 is
her goodbye. A character who has logged all 12 notes and wins
`crate-night:marigold_ledger` in a Quiet Crate triggers the ending:
Vole reads the ledger's first page aloud to the whole hall, Harrow's
figure leaves the gallery, and the logbook marks the ledger as read.

## Quests

Crate Night has no quests module and no quests. The notes take their
place as the story's steps; each is one row of content type
`crate-night:note` (text kept server-side), and each is found the same
way (R37). Note text summaries:

| Id | Act | Beat |
|----|-----|------|
| `crate-night:note_01` | 1 | "If you are reading this, the Marigold did not come home." Quill introduces herself and her cargo list. |
| `crate-night:note_02` | 1 | The crew is nervous; the bosun saw lights on the Gullrock reefs where no lighthouse stands. |
| `crate-night:note_03` | 1 | Brackwater: Inspector Harrow comes aboard and counts every crate twice. |
| `crate-night:note_04` | 1 | Harrow orders them out early, in fog, "for their own safety". |
| `crate-night:note_05` | 2 | Quill finds Saffra pepper in a Kettlemouth crate: her cargo has been restencilled. |
| `crate-night:note_06` | 2 | She starts a second ledger: true origins, false stencils, names. |
| `crate-night:note_07` | 2 | Three Brackwater merchants paid Harrow. She will not write their names in a letter. |
| `crate-night:note_08` | 2 | She will hide the ledger in the unclaimed pile, "where it will be counted and forgotten". |
| `crate-night:note_09` | 3 | Ashore and alone: the Marigold was scuttled on the reefs. The crew are safe; the ship is not. |
| `crate-night:note_10` | 3 | The ledger is a tarred oilcloth book in a ballast crate, "heavy and dull, as all honest things are". |
| `crate-night:note_11` | 3 | Harrow sells the Quiet Crate each month to his own man so the ledger never reaches the floor. |
| `crate-night:note_12` | 3 | Goodbye: "Put it in front of the whole hall. Vole will read anything aloud." |

## Dialogue beats

The dialogue module is off. "Talking" is clicking a figure, which sends
that player one line from the figure's line set as a system line
(content `crate-night:lines_<figure>`), or the auctioneer's banter to a
whole match (R23).

- **Vole (lectern):** clicking him between lots gives a rules tip from
  a set of 8. During a match he speaks on cues: opening the night,
  each round's Preview (naming the round's twist from M4), each Call
  ("Lot two! Small crate, Lisle stencil..."), each knock-down (by band,
  6 or more lines per band), the Last Lot ("And now, the crate the
  harbour wants kept quiet..."), Last Call and Closing (naming the
  winner, or "The House wins!" if a regular does).
- **Penhallow (pawn counter):** greets on opening the shop; a line when
  a sale is worth 100 or more ("Now that is worth something"); outside
  selling phases, "Counter's closed. Come back at the break."
- **Oyelaran (collector's table, M4):** names the set the player is
  closest to completing and what it lacks ("You have the watch and the
  sextant. Find me a lantern and a ship in a bottle."), or a line on
  selling a set.
- **Harrow (gallery):** one line at each Last Lot Preview from a set of
  4; after the ending beat, a parting line ("I shall be... elsewhere.")
  and his figure is gone for the rest of that match.
- **Minnow (quay):** the rules in five one-line tips, cycling.
- **Regulars:** one line when they take a seat, one when they win a lot
  and one when they step back (to the match, as system lines with their
  name).

## Endings and endgame

Each match ends at Closing with a winner and Vole's line. The story
ends per character: logging all 12 notes earns the Archivist title, and
winning the Marigold's ledger as an Archivist plays the ending beat
(Act 3). After that the game is the game: more nights, the collector's
sets, titles and the best-nights board.
