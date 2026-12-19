import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';
import { bots, startMatch, untilPhase } from './support/hall.ts';

scenario('operations: /auction-matches lists the running matches, /auction-end ends one and sends its seats to the quay', async (t) => {
  const world = await t.startGame(game, { seed: 2 });
  const auction = world.server.modules.use('auction');
  expect(world.command('auction-matches')).toMatchObject({ ok: true, output: 'No matches running.' });
  const players = await bots(world, 4);
  await startMatch(world, players);
  await untilPhase(world, 'preview');
  const key = auction.matches()[0]!.key;
  const list = world.command('auction-matches');
  expect(list.ok).toBe(true);
  expect(list.output).toContain('1 of 12 hall copies in use.');
  expect(list.output).toContain(`${key} (table A): preview, round 1 lot 0`);
  expect(list.output).toContain('p1 300, p2 300, p3 300, p4 300');
  // Players may not run them.
  expect((await players[0]!.command('/auction-matches')).ok).toBe(false);

  expect(world.command('auction-end match-99')).toMatchObject({ ok: false });
  expect(world.command(`auction-end ${key}`)).toMatchObject({ ok: true });
  await world.advance({ ticks: 5 });
  expect(auction.matches()).toEqual([]);
  for (const b of players) expect(b.mapId(), b.self().name).toBe('crate-night:quay');
  expect(players[0]!.heard().some((l) => l.text.startsWith('The house has closed this hall'))).toBe(true);
  // Ended early: no logbook records (R38).
  expect((players[0]!.self().components['logbook:record'] as { matches: number } | undefined)?.matches ?? 0).toBe(0);
  expect(world.command('auction-matches').output).toBe('No matches running.');
}, 120_000);
