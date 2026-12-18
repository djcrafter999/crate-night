# Kickoff: start Crate Night from this packet

You are the Claude Code session that starts **Crate Night**. This
packet is the plan. Do these steps in order, then stop and report.

1. **Unpack the packet.** If it arrived as a zip or as the single
   `crate-night-packet.md` file, recreate its files (each one is marked
   `=== FILE: <name> ===` in the single file). Keep them aside until
   step 3.
2. **Scaffold the game** in the repository root:
   `npx @flagstone-engine/cli@latest new crate-night --name "Crate Night"`,
   then `npm install`, `npx flagstone validate` and `npx flagstone test`.
   Both must pass. The packet targets engine v1.1.1; if `latest` is
   newer, read the engine CHANGELOG entries since v1.1.1 and note
   anything that changes the plan in `docs/engine-notes.md`. Look
   especially for a fix to a gap in `engine-notes.md` (vetoing inventory
   drop and pick-up, moving a spawned entity, item instance
   properties): if one has landed, note which workaround the game no
   longer needs.
3. **Put the plan in the repository.**
   - `design.md` replaces `docs/design.md`.
   - `story.md`, `content.md`, `milestones.md`, `art-and-audio.md` and
     `engine-notes.md` go into `docs/`.
   - `README.md` and `KICKOFF.md` go into `docs/packet/`.
   - Set the title in `CLAUDE.md` and `README.md` to Crate Night, and
     content ids to `crate-night:<name>`.
4. **Open the backlog.** Create a GitHub milestone for each milestone in
   `milestones.md`, and one issue for each entry in `backlog.md`, with
   its labels and milestone. If you cannot create issues, write them to
   `docs/backlog.md` and tell me so I can post them.
5. **Open a pull request** named "Start Crate Night from its packet"
   with steps 2-3. Do not start on milestone issues in it. (The
   scaffold's starter content is removed by the first M1 issue, not
   here.)
6. **Report:** the PR link, the number of issues opened, and anything in
   the packet that does not fit the current engine.

After that PR merges, work the backlog one issue at a time, in milestone
order, following `CLAUDE.md`.
