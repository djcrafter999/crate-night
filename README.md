# Crate Night

A party game of blind auctions, made with Flagstone: bid on sealed
crates from a dockside customs house by standing on your pad while the
price climbs, crack them open on stage, and flip the junk and treasures
to the pawnbroker before closing time. 4 to 8 players a match, up to 12
matches at once.

- `docs/design.md`: the game (rules R1-R41); `docs/story.md`,
  `docs/content.md`, `docs/art-and-audio.md` beside it.
- `docs/milestones.md`: six milestones from first playable to launch;
  the backlog is this repository's issues.
- `docs/engine-notes.md`: engine version, modules, settings and gaps.
- `flagstone.config.ts`, `content/`, `scripts/`, `tests/`: the game.
  Until the first M1 issue, these still hold the scaffold's starter game.

Commands, run in this folder:

```
flagstone validate         check everything
flagstone dev              play it: open the printed URL
flagstone docs             reference for config, content and modules
flagstone map ascii town   look at a map as text
```
