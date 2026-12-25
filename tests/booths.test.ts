import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { BOOTH_X } from '../map-scripts/hall.ts';
import { game } from './support/game-copy.ts';
import { bots, startMatch, untilPhase } from './support/hall.ts';

scenario('R14: seats go into their own booths after the Preview and out to the floor at a Sell break', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  const booth = (i: number) => auction.match()!.seatViews[i]!.booth;
  await untilPhase(world, 'call', 1, 1);
  await world.advance({ ticks: 2 });
  for (const [i, b] of players.entries()) expect([b.self().x, b.self().y], b.self().name).toEqual([BOOTH_X[booth(i) - 1], 10]);
  // Within a round they stay in their booths.
  await untilPhase(world, 'call', 1, 3);
  await world.advance({ ticks: 2 });
  for (const [i, b] of players.entries()) expect(b.self().x).toBe(BOOTH_X[booth(i) - 1]);
  await untilPhase(world, 'sell_break', 1);
  await world.advance({ ticks: 2 });
  for (const [i, b] of players.entries()) expect([b.self().x, b.self().y], b.self().name).toEqual([BOOTH_X[booth(i) - 1], 14]);
});

scenario('R14: a bot in booth 2 cannot reach booth 3\'s pad, or leave its booth', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await untilPhase(world, 'call', 1, 1);
  await world.advance({ ticks: 2 });
  const second = players.find((_, i) => auction.match()!.seatViews[i]!.booth === 2)!;
  expect((await second.moveTo(BOOTH_X[1], 9)).ok).toBe(true); // its own pad
  expect((await second.moveTo(BOOTH_X[2], 9)).ok).toBe(false);
  expect((await second.moveTo(21, 14)).ok).toBe(false);
  expect(second.self().x).toBe(BOOTH_X[1]);
});
