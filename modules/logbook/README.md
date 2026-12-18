# logbook

Crate Night's records per character (design.md, R37 to R41): matches
played, wins, best night, best single-lot profit, sets sold, crate notes
logged, the ledger read and the chosen title. The record is a saved
component (`logbook:record`, sent to its owner only), so it lasts across
logins and server restarts.

```ts
import { logbook } from '#logbook';

modules: [[logbook, {}]]
```

## Config

None yet.

## Content types

| Folder | What | Browser gets it? |
|--------|------|------------------|
| `note` | One of the twelve crate notes: number, act, text (R37) | **no** (`serverOnlyContent`): a text goes only to its finder |

## Events

- `logbook:note` `{ number, act, text }`: the note reader, to the
  player who just found a note (number null: the blank page).

## Components

- `logbook:record` `{ matches, wins, bestNight, bestLot, sets, notes,
  ledgerRead, title }`: saved with the character.

## API (`ctx.use('logbook')`)

- `record(character)`: a character's record (`char:<id>`).
- `addMatch(character, { won, coin, bestLot, sets })`: R38, one match
  more. The auction module calls it at Closing for each human seat that
  did not leave, never for regulars or a match ended early. A character
  not in the world then (gone after a disconnect) gets it at their next
  login: it waits in the module's store.
- `foundNote(character)`: R37, a crate note won: the lowest unlogged
  number, logged at once and opened in the finder's note reader; null
  (a blank page) with all 12. The auction module calls it when a human
  seat wins a lot holding a `crate_note`, and takes every note out of
  the bags at Closing.
