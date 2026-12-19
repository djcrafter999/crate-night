import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SqliteStorage } from '@flagstone-engine/server';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type { LogbookRecord } from '../modules/logbook/shared.ts';
import { game } from './support/game-copy.ts';

/**
 * #63: a backup of the live database (what `flagstone db backup` and the
 * daily timer make, docs/operations.md) restores a logbook record and the
 * best-nights board.
 */
scenario('#63: a server started on a backup copy has the logbook record and the best nights board', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'crate-night-backup-'));
  const live = new SqliteStorage({ path: join(dir, 'live.db') });
  const world = await t.startGame(game, { seed: 1, storage: live });
  const ann = await world.bot('ann');
  await world.advance({ ticks: 2 });
  expect(world.command('logbook-set ann {"matches":7,"wins":3,"bestNight":812,"bestLot":240}').ok).toBe(true);
  world.server.modules.use('logbook').closeNight([{ name: 'ann', coin: 812 }]);
  await world.advance({ ticks: 2 });
  const record = ann.self().components['logbook:record'] as LogbookRecord;
  expect(record).toMatchObject({ matches: 7, wins: 3, bestNight: 812, bestLot: 240 });
  const board = world.server.modules.use('logbook').bestNights();
  expect(board).toEqual([{ name: 'ann', coin: 812, match: 1 }]);
  expect(world.command('save').ok).toBe(true);

  // The backup is taken while the server runs, as the timer does.
  await SqliteStorage.backupFile(join(dir, 'live.db'), join(dir, 'backup.db'));

  const restored = await t.startGame(game, { seed: 1, storage: new SqliteStorage({ path: join(dir, 'backup.db') }) });
  const back = await restored.bot('ann');
  await restored.advance({ ticks: 2 });
  expect(back.self().components['logbook:record']).toEqual(record);
  expect(restored.server.modules.use('logbook').bestNights()).toEqual(board);
}, 60_000);
