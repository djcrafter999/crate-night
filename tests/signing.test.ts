import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';
import { bots, sign } from './support/hall.ts';

const TICKS_PER_S = 20;

scenario('R1: three players on the pads never start a match', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 3);
  for (const [i, b] of players.entries()) await sign(b, i, world);
  await world.advance({ ticks: 1 });
  expect(auction.table().signed).toHaveLength(3);
  expect(auction.table().startsAt).toBeNull();
  // (Not quite the 60 s after which regulars fill the table: R3, tests/regular-seats.test.ts.)
  await world.advance({ seconds: 55 });
  expect(auction.match()).toBeNull();
  // Stepping off unsigns.
  await players[0]?.step('south');
  await world.advance({ ticks: 6 });
  expect(auction.table().signed).toHaveLength(2);
});

scenario('R2: a fourth player starts a 20 s countdown that starts the match', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  for (const [i, b] of players.slice(0, 3).entries()) await sign(b, i, world);
  await sign(players[3]!, 5, world);
  await world.advance({ ticks: 1 });
  const startsAt = auction.table().startsAt;
  expect(startsAt).not.toBeNull();
  expect(Math.abs((startsAt ?? 0) - world.tick - 20 * TICKS_PER_S)).toBeLessThanOrEqual(1);
  // The table tells every bot in the hall who is signed and when it starts.
  const shown = players[0]!.events().filter((e) => e.name === 'auction:table').at(-1)?.data as { signed: string[]; startsAt: number };
  expect(shown.signed).toEqual(['p1', 'p2', 'p3', 'p4']);
  expect(shown.startsAt).toBe(startsAt);
  await world.advance({ ticks: (startsAt ?? 0) - world.tick - 1 });
  expect(auction.match()).toBeNull();
  await world.advance({ ticks: 1 });
  expect(auction.match()?.seats).toEqual(players.map((b) => b.self().id));
});

scenario('R2: dropping below four players stops the countdown', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  for (const [i, b] of players.entries()) await sign(b, i, world);
  await world.advance({ seconds: 10 });
  expect(auction.table().startsAt).not.toBeNull();
  await players[1]?.step('south');
  await world.advance({ ticks: 6 });
  expect(auction.table().startsAt).toBeNull();
  await world.advance({ seconds: 30 });
  expect(auction.match()).toBeNull();
  // Signing again starts a fresh 20 s countdown.
  await sign(players[1]!, 1, world);
  await world.advance({ ticks: 1 });
  expect(Math.abs((auction.table().startsAt ?? 0) - world.tick - 20 * TICKS_PER_S)).toBeLessThanOrEqual(1);
});

scenario('R2: with all eight pads taken the match starts 5 s later', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 8);
  for (const [i, b] of players.slice(0, 7).entries()) await sign(b, i, world);
  await world.advance({ seconds: 2 });
  await sign(players[7]!, 7, world);
  await world.advance({ ticks: 1 });
  const startsAt = auction.table().startsAt ?? 0;
  expect(Math.abs(startsAt - world.tick - 5 * TICKS_PER_S)).toBeLessThanOrEqual(1);
  await world.advance({ ticks: startsAt - world.tick - 1 });
  expect(auction.match()).toBeNull();
  await world.advance({ ticks: 1 });
  expect(auction.match()?.seats).toHaveLength(8);
});
