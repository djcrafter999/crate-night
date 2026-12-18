import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';
import { bots, clockEvents, startMatch, stepOff, stepOn, toCall, untilPhase } from './support/hall.ts';

scenario('R15: a seat not on its pad when the Call ends is out of the lot', async (t) => {
  const world = await t.startGame(game);
  const players = await bots(world, 4);
  await startMatch(world, players);
  await toCall(world, 1, 1);
  await stepOn(world, players.slice(0, 3));
  await untilPhase(world, 'clock', 1, 1);
  const first = clockEvents(players[0]!, 1, 1)[0]!;
  expect(first.in.sort()).toEqual(['p1', 'p2', 'p3']);
  expect(first.out).toEqual(['p4']);
});

scenario('R16: the price climbs by 2 under 60, by 5 under 150 and by 10 from 150, every 500 ms', async (t) => {
  const world = await t.startGame(game);
  const players = await bots(world, 4);
  await startMatch(world, players);
  await toCall(world, 1, 1);
  await stepOn(world, players.slice(0, 2));
  await untilPhase(world, 'reveal', 1, 1, 4000);
  const events = clockEvents(players[3]!, 1, 1).filter((e) => e.result === null);
  const prices = events.map((e) => e.price);
  const expected = [prices[0]!];
  while (expected.length < prices.length) {
    const p = expected.at(-1)!;
    expected.push(p + (p < 60 ? 2 : p < 150 ? 5 : 10));
  }
  expect(prices).toEqual(expected);
  for (const p of [56, 58, 60, 65, 70, 145, 150, 160]) expect(prices).toContain(p);
  for (let i = 1; i < events.length; i++) expect(events[i]!.nextAt! - events[i - 1]!.nextAt!).toBe(10);
});

scenario('R17: a seat that steps off and back on stays out', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await toCall(world, 1, 1);
  await stepOn(world, players.slice(0, 3));
  await untilPhase(world, 'clock', 1, 1);
  await world.advance({ ticks: 12 });
  await stepOff(world, [players[0]!]);
  await world.advance({ ticks: 2 });
  await stepOn(world, [players[0]!]);
  await world.advance({ ticks: 25 });
  const last = clockEvents(players[3]!, 1, 1).at(-1)!;
  expect(last.in.sort()).toEqual(['p2', 'p3']);
  expect(last.out).toContain('p1');
  expect(auction.match()!.phase).toBe('clock');
});

scenario('R18: a seat with 30 coin is taken out before the price shows 32', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  inventory.addCurrency(players[0]!.self().id as EntityId, -270);
  await toCall(world, 1, 1);
  await stepOn(world, players.slice(0, 2));
  await untilPhase(world, 'clock', 1, 1);
  for (let i = 0; i < 400 && auction.result() === null; i++) await world.advance({ ticks: 1 });
  const events = clockEvents(players[3]!, 1, 1);
  expect(events.some((e) => e.price === 32)).toBe(false);
  expect(Math.max(...events.map((e) => e.price))).toBe(30);
  expect(auction.result()).toEqual({ winner: players[1]!.self().id, price: 30 });
});

scenario('R19: the last seat in wins at the price showing', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await toCall(world, 1, 1);
  await stepOn(world, players.slice(0, 3));
  await untilPhase(world, 'clock', 1, 1);
  await world.advance({ ticks: 31 });
  await stepOff(world, [players[0]!]);
  await world.advance({ ticks: 20 });
  await stepOff(world, [players[1]!]);
  await world.advance({ ticks: 1 });
  const events = clockEvents(players[3]!, 1, 1);
  const showing = events.filter((e) => e.result === null).at(-1)!.price;
  expect(showing).toBeGreaterThan(20);
  expect(auction.result()).toEqual({ winner: players[2]!.self().id, price: showing });
  expect(events.at(-1)).toMatchObject({ result: 'sold', winner: 'p3', price: showing });
  expect(auction.match()!.phase).toBe('reveal');
});

scenario('R19: a lone entrant wins at the opening price', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await toCall(world, 1, 1);
  await stepOn(world, [players[2]!]);
  await untilPhase(world, 'reveal', 1, 1);
  expect(auction.result()).toEqual({ winner: players[2]!.self().id, price: auction.lots()[0]!.hints.opening });
});

for (const seed of [1, 2, 3, 4]) {
  scenario(`R19: two seats stepping off on the same step are drawn between (seed ${seed})`, async (t) => {
    const world = await t.startGame(game, { seed });
    const auction = world.server.modules.use('auction');
    const players = await bots(world, 4);
    await startMatch(world, players);
    await toCall(world, 1, 1);
    await stepOn(world, players.slice(0, 2));
    await untilPhase(world, 'clock', 1, 1);
    await world.advance({ ticks: 23 });
    await stepOff(world, players.slice(0, 2));
    await world.advance({ ticks: 1 });
    const showing = clockEvents(players[3]!, 1, 1).filter((e) => e.result === null).at(-1)!.price;
    const r = auction.result();
    expect([players[0]!.self().id, players[1]!.self().id]).toContain(r?.winner);
    expect(r?.price).toBe(showing);
  });
}

scenario('R20: with nobody on a pad when the Call ends, the lot is passed in', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await toCall(world, 1, 1);
  await untilPhase(world, 'reveal', 1, 1);
  expect(auction.result()).toEqual({ winner: null, price: auction.lots()[0]!.hints.opening });
  expect(clockEvents(players[0]!, 1, 1).at(-1)!.result).toBe('passed');
});
