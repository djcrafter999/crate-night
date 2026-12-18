# Crate Night: development packet

A complete plan for building **Crate Night** with the Flagstone engine.
It was made in the Game Studio project, round 2026-12-v1.1.1-r6, and
targets Flagstone **v1.1.1**.

> A party game of blind auctions: bid on sealed crates from a dockside
> customs house by standing on your pad while the price climbs, crack
> them open on stage, and flip the junk and treasures to the pawnbroker
> before closing time.

## How to use this packet

1. Create a GitHub repository for the game (private if it will hold paid
   art) and a new Claude Code project with that repository attached. Use
   an environment whose network allows `registry.npmjs.org`.
2. Paste `PROJECT-INSTRUCTIONS.md` into the new project's instructions.
3. Drag this packet into the project: the `crate-night.zip`, or the
   single file `crate-night-packet.md` if zips are awkward. Both hold
   the same thing.
4. Send the first message: **"Start from KICKOFF.md in the packet."**

## What's inside

Read in this order; the single-file version follows it too.

| File | What it is | Where it ends up in the game repo |
|------|------------|-----------------------------------|
| `README.md` | This page | `docs/packet/README.md` |
| `PROJECT-INSTRUCTIONS.md` | Text for the new project's instructions | (pasted, not committed) |
| `KICKOFF.md` | The first task for the game project's Claude | `docs/packet/KICKOFF.md` |
| `design.md` | What the game is: pitch, rules R1-R41, systems, maps, modules | `docs/design.md` (replaces the scaffold's) |
| `story.md` | World, characters, plot in acts, the twelve crate notes, dialogue beats | `docs/story.md` |
| `content.md` | Every map, figure, item, manifest, line set, shop, effect and sound, with ids | `docs/content.md` |
| `milestones.md` | Six milestones from first playable to launch | `docs/milestones.md` |
| `backlog.md` | 66 issues to open, grouped by milestone | GitHub issues |
| `art-and-audio.md` | Style guide and asset list with licensing | `docs/art-and-audio.md` |
| `engine-notes.md` | Engine version, modules, config, gaps | `docs/engine-notes.md` |

## At a glance

- **Genre and tone:** auction party game, loud and comedic
- **Players per world:** 4 to 8 per match, up to 12 matches (96
  players) at once, each in its own copy of the hall; house regulars
  fill short tables
- **Modules:** inventory, shops, chat, particles, audio; game-local
  `auction` and `logbook`
- **Milestones:** 6, from first playable to launch
- **Scope:** small to medium
