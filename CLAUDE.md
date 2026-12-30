# Crate Night

A Flagstone game (top-down, tile-based, multiplayer, in the browser).

## Read first

1. `docs/design.md`: what the game is. Keep it current.
2. `AUTHORING.md`: the folder, the content formats, scripts and tests.
   `npx flagstone docs` has the full reference.
3. The open issues of this repository that the task touches: they are
   the backlog.

## Plugin

`.claude/settings.json` adds the `flagstone-studio` marketplace and
enables its plugin (skills for making Flagstone games, such as drawing
pixel art in code). Claude Code offers to install it when it trusts this
folder. To install it by hand:

```
/plugin marketplace add djcrafter999/flagstone-studio
/plugin install flagstone-studio@flagstone-studio
```

The marketplace repository is private: you need GitHub access to it.

## How to work

- Change the game in small steps. After each: `npx flagstone validate`,
  then `npx flagstone test`. Both must pass before you move on.
- Look at your maps (`npx flagstone map ascii <map>`) and, for art and UI,
  take a screenshot (`npx flagstone screenshot --out shot.png`) and look at it.
- Start new content from existing objects (`npx flagstone content new
  <type> <name> --from <id>`); add art with `npx flagstone art`.
- Write a scenario test in `tests/` for every rule a script implements.
- Use `--json` when you parse a command's output.
- When a rule, map or system changes, update `docs/design.md` in the same
  commit. Ideas and bugs for later become issues, not notes.
- Commits are small, one change each, with an imperative subject
  (`maps: add the mill`). CI (`.github/workflows/ci.yml`) runs
  validate, test and build on every pull request.
- Commit `package-lock.json`: CI installs from it with `npm ci`.

## Team rules

- Merging and approvals follow the project instructions.
- Every pull request that changes what players see or hear shows it in
  the description: screenshots taken after the work is done, or a
  capture where motion matters.
- End each milestone with a visual HTML report: what was built,
  screenshots and captures, test results, and what is next.
- List known engine problems, and stand-ins for missing engine
  features, in `docs/engine-notes.md`. Label the open issue for each
  stand-in `engine`.

## Public repository check

Treat everything here as public: files, pictures, commit messages and
authors, branches, pull requests, issues, comments and logs.

- Leave out: keys and passwords, anything about the owner's name, job or
  private life (write "the owner"), links to private Claude pages, chat
  text, names and links of private repositories (the plugin setting is the
  one exception), and security problems that are not meant to be public.
- Commit as a GitHub no-reply address. Leave out credit lines that carry a
  session or project link, or a person's name, also when a tool adds them.
- `.github/workflows/privacy.yml` runs `.github/privacy-check.mjs` on every
  pull request and again when its text is edited. It reads what the pull
  request adds: every commit, file names, its title and description. A hit
  names the place and the rule, never the text.
- Run it before each push: `node .github/privacy-check.mjs` (set `PR_TITLE`
  and `PR_BODY` to check the pull request's text too).
- Words that are private themselves never go in a file here. The check
  takes them from the repository secret `PRIVATE_WORDS`; without it, only
  the general rules run.
- It cannot judge meaning, read text drawn in a picture, or see issues and
  comments. Read those against this list yourself.
- Loosening or skipping the check waits for the owner's yes.

## Rules

- Content is JSON in `content/`; logic is TypeScript in `scripts/`.
- Scripts are deterministic: use `ctx.rng` and ticks, never `Math.random`
  or `Date`.
- IDs are `crate-night:<name>`.
- `data/` holds the database and generated files: never commit it.
- Art packs as bought go in `art-source/`, which git ignores. Only what
  `npx flagstone art` imports into `content/` is committed. List every
  art, sound and music source with its license in `CREDITS.md`. A
  repository holding paid art stays private.

## The engine

- Do not edit `node_modules/`.
- Send engine problems to the flagstone-engine project as a message; do
  not file them on its repository. Search its
  [open issues](https://github.com/djcrafter999/flagstone-engine/issues)
  first. Include the engine version (from `package-lock.json`), the
  command and its full output with the problem code, and a failing
  scenario test that shows the problem as the smallest repro.
- A module only this game needs lives here (`npx flagstone module new
  <id>`). One that any game could use is proposed to the
  flagstone-engine project in a message.
- Upgrade the engine only in a round the director starts, to that
  round's exact version: read the
  [CHANGELOG](https://github.com/djcrafter999/flagstone-engine/blob/main/CHANGELOG.md),
  run `npm install --save-exact @flagstone-engine/cli@<version>` and the
  same for each `@flagstone-engine/*` package in `package.json`, then
  validate and test.
