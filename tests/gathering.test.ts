import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { boothsOf } from '../modules/auction/booths.ts';
import { game } from './support/game-copy.ts';
import { bots, SIGN_PADS_B, startMatch } from './support/hall.ts';

scenario('R6: a full table arrives in the hall spread out, each seat in its booth\'s column, so no two names overlap', async (t) => {
  const world = await t.startGame(game, { seed: 1 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 8);
  await startMatch(world, players, SIGN_PADS_B);
  expect(auction.match()?.phase).toBe('gathering');
  const hall = world.server.world.instanceOf(players[0]!.self().id as EntityId)!;
  const seats = auction.match()!.seats;
  const at = seats.map((id) => {
    const { x, y } = players.find((b) => b.self().id === id)!.self();
    return { x, y };
  });
  expect(at.map((p) => p.x)).toEqual(boothsOf(hall).map((b) => b.pad.x));
  // A name is up to 16 letters, under 4 tiles wide: seats on one row stand at least 4 tiles apart.
  for (const [i, a] of at.entries())
    for (const b of at.slice(i + 1)) if (a.y === b.y) expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(4);
  // Everyone is still at the gathering spot, clear of the plinths and the door.
  for (const p of at) expect(Math.abs(p.y - 21)).toBeLessThanOrEqual(1);
}, 60_000);
