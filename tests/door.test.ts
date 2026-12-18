import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { tagsAt } from '../modules/auction/tiles.ts';
import { gameWith, SHORT_MATCH } from './support/game-copy.ts';
import { bots, startMatch, untilPhase } from './support/hall.ts';

scenario('R6: the hall door stays shut through the match, opens at Closing, and leads back to the quay', async (t) => {
  const world = await t.startGame(gameWith(SHORT_MATCH), { seed: 1 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  const [p1, p2] = players;
  await startMatch(world, players);
  const hall = world.server.world.instanceOf(p1!.self().id as EntityId)!;
  const door = () => [tagsAt(hall, 21, 31), tagsAt(hall, 22, 31)];
  // No signing table in the hall any more.
  for (let x = 18; x <= 25; x++) expect(tagsAt(hall, x, 27)).not.toContain('sign');
  // In the Preview a seat on the floor cannot walk through the door.
  await untilPhase(world, 'preview', 1);
  expect(door()).toEqual([['door_closed'], ['door_closed']]);
  // (Seats arrive in a huddle at the gathering spot: p1 is placed clear of it first.)
  world.command('teleport p1 21 28');
  await world.advance({ ticks: 2 });
  expect(await p1!.moveTo(21, 30)).toEqual({ ok: true });
  expect((await p1!.moveTo(21, 31)).ok).toBe(false);
  expect(p1!.mapId()).toBe('crate-night:hall');
  // Through the Clock and the Last Lot it stays shut.
  await untilPhase(world, 'call', 1, 1);
  expect(door()).toEqual([['door_closed'], ['door_closed']]);
  await untilPhase(world, 'last_call');
  expect(door()).toEqual([['door_closed'], ['door_closed']]);
  // At Closing it opens: a seat that steps onto it is on the quay at once, beside table A.
  await untilPhase(world, 'closing');
  await world.advance({ ticks: 1 });
  expect(door()).toEqual([['door'], ['door']]);
  world.command('teleport p2 22 28');
  await world.advance({ ticks: 2 });
  expect(await p2!.moveTo(22, 30)).toEqual({ ok: true });
  await p2!.moveTo(22, 31);
  await world.advance({ ticks: 3 });
  expect(p2!.mapId()).toBe('crate-night:quay');
  expect(auction.match()?.phase).toBe('closing');
  expect(players.filter((b) => b.mapId() === 'crate-night:hall')).toHaveLength(3);
  // When Closing ends every other seat follows.
  for (let i = 0; i < 1000 && auction.match() !== null; i++) await world.advance({ ticks: 1 });
  await world.advance({ ticks: 3 });
  for (const b of players) {
    expect(b.mapId()).toBe('crate-night:quay');
    expect(Math.abs(b.self().x - 11) + Math.abs(b.self().y - 10)).toBeLessThanOrEqual(4);
  }
}, 60_000);
