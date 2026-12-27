# Operations

How Crate Night runs in production, how it is backed up, and the commands
moderators use. The deploy files are in `deploy/`; the engine's
`docs/deploy.md` (in the Flagstone repository) explains each part.

## Running it

The server needs a Linux host with 2 cores and 2 GB of memory. The game
itself uses under 200 MB with 96 players in 12 matches, but an update
builds the new version beside it, which takes about 500 MB more
(`docs/balance.md`, Memory). Point a domain's A record at the host first, so
Caddy can get a certificate.

With Docker (the default):

```sh
git clone https://github.com/djcrafter999/crate-night.git /srv/crate-night
cd /srv/crate-night
echo "DOMAIN=play.example.com" > deploy/.env
docker compose -f deploy/compose.yaml up -d --build
curl https://play.example.com/health
```

Caddy serves HTTPS and passes WebSockets through; the game listens on
127.0.0.1:3000 only and runs with `--trust-proxy`, so bans and login
limits see the players' own addresses. The database is in the
`game_data` volume (`/game/data/crate-night.db` in the container).

Without Docker, install Node 24.11 or newer, run `npm ci && npx
flagstone build`, and use `deploy/crate-night.service` (systemd) with the
Caddyfile.

To update: `git pull`, then the same `docker compose ... up -d --build`.
The server saves and stops cleanly on SIGTERM (30 s grace).

### Deploying from GitHub

The Deploy workflow (Actions, run by hand) does the steps above over
SSH and then plays one match on the live server with four bots
(`tools/smoke.ts`). It needs these repository secrets: `DEPLOY_HOST`,
`DEPLOY_USER` (a user on the host that can run `docker` and write
`/srv/crate-night`), `DEPLOY_SSH_KEY` (a private key that user accepts),
`DEPLOY_DOMAIN`, and optionally `DEPLOY_KNOWN_HOSTS` (the host's
`ssh-keyscan` line). The smoke test also runs from any machine:
`node tools/smoke.ts --url https://play.example.com`.

### The first moderator

Accounts are made in the game. Make yours an admin from the host:

```sh
docker compose -f deploy/compose.yaml exec game node node_modules/@flagstone-engine/cli/dist/bin.js admin setrole <account> admin
```

An admin can then give others the moderator role in game with
`/setrole <account> moderator`.

## Backups

`flagstone db backup` copies the database while the server runs. Run it
daily and keep 14 days:

- **Docker:** a cron line on the host, as root:

  ```
  17 4 * * * cd /srv/crate-night && docker compose -f deploy/compose.yaml exec -T game node node_modules/@flagstone-engine/cli/dist/bin.js db backup --json && docker compose -f deploy/compose.yaml exec -T game find data/backups -name '*.db' -mtime +14 -delete
  ```

  Backups land in the volume, in `data/backups/`. Copy them off the host
  too (`docker compose -f deploy/compose.yaml cp game:/game/data/backups/. ./backups`).
- **systemd:** `deploy/crate-night-backup.service` and `.timer` do the
  same; enable the timer with `systemctl enable --now
  crate-night-backup.timer`.

### Restoring

The order matters. After a crash, the newest writes are still in
`crate-night.db-wal` beside the database. If that file is there when the
server starts, SQLite applies it to the backup you copied in, so the
backup is not restored and nothing says so. Stop the server and delete
`crate-night.db-wal` and `crate-night.db-shm` before the backup goes in.
Everything saved since the backup is lost.

With Docker, from `/srv/crate-night`:

1. Stop the game:

   ```sh
   docker compose -f deploy/compose.yaml stop game
   ```

2. Pick a backup in the volume:

   ```sh
   docker compose -f deploy/compose.yaml run --rm --no-deps game ls data/backups
   ```

   If the one you want is only off the host, put it there first:
   `docker compose -f deploy/compose.yaml cp backups/crate-night-<time>.db game:/game/data/backups/`.
3. Delete the old database with its `-wal` and `-shm` files, and put the
   backup in its place. If the backup's name is wrong, this stops before
   it deletes anything:

   ```sh
   docker compose -f deploy/compose.yaml run --rm --no-deps game sh -c 'cp data/backups/crate-night-<time>.db data/restore.db && rm -f data/crate-night.db data/crate-night.db-wal data/crate-night.db-shm && mv data/restore.db data/crate-night.db'
   ```

   Don't use `docker compose cp` straight onto `crate-night.db`: the file
   then belongs to root, the game can't write to it, and every login
   fails.
4. Start it:

   ```sh
   docker compose -f deploy/compose.yaml start game
   ```

5. Log in with an account that is older than the backup, to check it.

With systemd, the same from `/srv/crate-night`:

```sh
sudo systemctl stop crate-night
sudo -u flagstone sh -c 'cp data/backups/crate-night-<time>.db data/restore.db && rm -f data/crate-night.db data/crate-night.db-wal data/crate-night.db-shm && mv data/restore.db data/crate-night.db'
sudo systemctl start crate-night
```

What a backup holds: accounts and characters, each character's logbook
record (matches, wins, best night, notes, sets, title) and the
best-nights board. Matches in progress are not saved: a restart ends
them (R30). `tests/backup.test.ts` checks that a server started on a
backup has a logbook record and the board.

## Moderation

Run commands in game with a `/` in the chat box, or from the host with
`... bin.js admin <command>` (as the admin "cli"). `/help` lists what a
role may run.

| Command | Role | Does |
|---|---|---|
| `/chat:mute <name> <minutes>` | moderator | Mutes a player in every channel. `/chat:unmute <name>` lifts it. |
| `/kick <name> [reason]` | moderator | Disconnects a player. Their seat stays (R30). |
| `/ban <account> [30m\|12h\|7d\|perm] [reason]` | moderator | Bans an account; `/unban <account>`. |
| `/auction-matches` | moderator | Lists the running matches: key, table, phase, round and lot, each seat's coin, and how many of the 12 hall copies are in use. |
| `/auction-end <match key>` | moderator | Ends a stuck match at once, without Closing or records; its seats go back to the quay. |
| `/logbook-set <player> <json>` | admin | Corrects fields of a player's logbook record, e.g. `{"wins":3}`. |
| `/teleport <name> <x> <y>` | moderator | Moves a player on their map. |
| `/save` | admin | Saves every character now. |
| `/shutdown` | admin | Saves and stops the server (Docker restarts it). |

The hall copies are the auction module's (R4), not the engine's
`instances` module, so `/auction-matches` and `/auction-end` are the
commands for them.

## Soak test

Before announcing, keep bots playing on the live server for a day
(#64):

```sh
SOAK_MINUTES=1440 docker compose -f deploy/compose.yaml --profile soak run --rm soak
```

The `soak` service runs `tools/soak.ts` beside the game: 38 bots sign
at both tables and 2 more always sign as a pair at table B, so the
regulars fill that table. Every minute it reads `/auction-matches` and
the server's memory. It fails if a match stays in one phase for 10
minutes, more than 12 hall copies run, memory grows over 20% from
minute 30 to the end, or a match is left over once the bots stop. The
summary is in the game's data volume, `data/soak/soak.md`. Locally, the
same tool runs against a dev server: `node tools/soak.ts --url
http://127.0.0.1:3000 --minutes 60`.

## Watching it

- `GET /health` answers `{"ok":true,"players":...,"connections":...}`.
- `docker compose -f deploy/compose.yaml logs -f game` shows the JSON log;
  the server logs "slow ticks" when a tick's p95 passes half the 50 ms
  budget, and each match that ends early.
