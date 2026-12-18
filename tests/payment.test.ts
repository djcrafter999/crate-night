import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { BOOTH_X } from '../map-scripts/hall.ts';
import { game } from './support/game-copy.ts';
import { bots, startMatch, stepOn, toCall, untilPhase } from './support/hall.ts';

scenario('R21: the winner pays exactly the price and gets the contents', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await toCall(world, 1, 1);
  await stepOn(world, [players[1]!]);
  await untilPhase(world, 'reveal', 1, 1);
  const id = players[1]!.self().id as EntityId;
  const lot = auction.lots()[0]!;
  expect(auction.result()).toEqual({ winner: id, price: lot.hints.opening });
  expect(inventory.currency(id)).toBe(300 - lot.hints.opening);
  for (const [item, n] of lot.contents) expect(inventory.count(id, item), item).toBe(n);
  expect(auction.match()!.seatViews.find((s) => s.entity === id)!.lotsWon).toBe(1);
  for (const other of [0, 2, 3]) expect(inventory.currency(players[other]!.self().id as EntityId)).toBe(300);
});

scenario('R21, R27: overflow lands on the booth tile for the winner alone, even after 30 s', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  const winner = players[0]!;
  const id = winner.self().id as EntityId;
  inventory.give(id, 'crate-night:gold_bar', 30); // 30 slots of unstackable bars: a full bag
  await toCall(world, 1, 1);
  await stepOn(world, [winner]);
  await untilPhase(world, 'reveal', 1, 1);
  await world.advance({ ticks: 2 });
  const booth = auction.match()!.seatViews[0]!.booth;
  const x = BOOTH_X[booth - 1]!;
  const ground = winner.entities().filter((e) => e.components['inventory:ground'] !== undefined);
  const contents = [...auction.lots()[0]!.contents];
  expect(ground.length).toBeGreaterThanOrEqual(contents.length);
  for (const g of ground) expect([g.x, g.y]).toEqual([x, 10]);
  // Another seat, put right next to it, may not take it, even after the engine's usual 30 s.
  const thief = players[1]!;
  await world.advance({ seconds: 31 }); // past the engine's default 30 s ownership; now a Sell break, booths empty
  world.command(`teleport ${thief.self().name} ${x} 9`);
  await world.advance({ ticks: 2 });
  expect([thief.self().x, thief.self().y]).toEqual([x, 9]);
  const before = inventory.count(thief.self().id as EntityId, contents[0]![0]);
  expect(await thief.intent('inventory:pickUp', { entity: ground[0]!.id })).toEqual({ ok: false, code: 'not_yours' });
  expect(inventory.count(thief.self().id as EntityId, contents[0]![0])).toBe(before);
  // The winner can, once there is room in the bag.
  inventory.take(id, 'crate-night:gold_bar', 5);
  world.command(`teleport ${winner.self().name} ${x} 10`);
  await world.advance({ ticks: 2 });
  expect(await winner.intent('inventory:pickUp', { entity: ground[0]!.id })).toEqual({ ok: true });
});

scenario('R27: dropping an item in the hall is refused, and nothing moves between two players', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const [ann, bob] = await bots(world, 2);
  const a = ann!.self().id as EntityId;
  const b = bob!.self().id as EntityId;
  inventory.give(a, 'crate-night:bronze_bell', 1);
  inventory.addCurrency(a, 100);
  expect(await ann!.intent('inventory:drop', { bag: 0 })).toEqual({ ok: false, code: 'no_drops_in_the_hall' });
  for (const [intent, data] of [
    ['trade:request', { player: 'p2' }],
    ['trade:offer', { slot: 0, count: 1 }],
    ['inventory:give', { player: 'p2', bag: 0 }],
  ] as const)
    expect((await ann!.intent(intent, data)).ok, intent).toBe(false);
  await world.advance({ seconds: 2 });
  expect(inventory.count(a, 'crate-night:bronze_bell')).toBe(1);
  expect(inventory.currency(a)).toBe(100);
  expect(inventory.count(b, 'crate-night:bronze_bell')).toBe(0);
  expect(inventory.currency(b)).toBe(0);
  expect(bob!.entities().filter((e) => e.components['inventory:ground'] !== undefined)).toEqual([]);
});
