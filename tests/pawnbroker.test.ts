import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';
import { type Bot, bots, startMatch, toCall, untilPhase } from './support/hall.ts';

const slotOf = (b: Bot, item: string): number =>
  ((b.self().components['inventory:bag'] as { slots: ({ item: string } | null)[] }).slots).findIndex((s) => s?.item === item);

scenario('R25: in a Sell break the pawn counter buys a bell for 144, refuses mouldy dates, and buys back', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const shops = world.server.modules.use('shops');
  const players = await bots(world, 4);
  await startMatch(world, players);
  const ann = players[0]!;
  const id = ann.self().id as EntityId;
  await untilPhase(world, 'sell_break', 1);
  await world.advance({ ticks: 2 });
  const coin = inventory.currency(id);
  inventory.give(id, 'crate-night:bronze_bell', 1);
  inventory.give(id, 'crate-night:mouldy_dates', 2);
  expect(await ann.moveTo(39, 18)).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(shops.current(id)?.shop).toBe('crate-night:pawnbroker');
  expect(ann.heard().some((l) => l.text.startsWith('Penhallow:'))).toBe(true);
  expect(await ann.intent('shops:sell', { slot: slotOf(ann, 'crate-night:bronze_bell'), count: 1 })).toEqual({ ok: true });
  expect(inventory.currency(id)).toBe(coin + 144);
  expect(await ann.intent('shops:sell', { slot: slotOf(ann, 'crate-night:mouldy_dates'), count: 1 })).toEqual({
    ok: false,
    code: 'not_bought_here',
  });
  expect(await ann.intent('shops:buyBack', { index: 0 })).toEqual({ ok: true });
  expect(inventory.currency(id)).toBe(coin);
  expect(inventory.count(id, 'crate-night:bronze_bell')).toBe(1);
  // Stepping off the counter closes the shop.
  await ann.step('west');
  await world.advance({ ticks: 2 });
  expect(shops.current(id)).toBeUndefined();
  expect(await ann.intent('shops:sell', { slot: slotOf(ann, 'crate-night:bronze_bell'), count: 1 })).toEqual({ ok: false, code: 'no_shop_open' });
});

scenario('R25: the shop closes when the phase ends', async (t) => {
  const world = await t.startGame(game);
  const shops = world.server.modules.use('shops');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await untilPhase(world, 'sell_break', 1);
  await world.advance({ ticks: 2 });
  expect(await players[0]!.moveTo(39, 17)).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(shops.current(players[0]!.self().id as EntityId)).toBeDefined();
  await untilPhase(world, 'preview', 2);
  await world.advance({ ticks: 1 });
  expect(shops.current(players[0]!.self().id as EntityId)).toBeUndefined();
});

scenario('R26: outside selling phases the counter does nothing and Penhallow says it is closed', async (t) => {
  const world = await t.startGame(game);
  const shops = world.server.modules.use('shops');
  const inventory = world.server.modules.use('inventory');
  const players = await bots(world, 5);
  await startMatch(world, players.slice(0, 4));
  // A seat during the Preview, and an onlooker (not seated) during a Clock-time phase.
  const ann = players[0]!;
  await untilPhase(world, 'preview', 1);
  expect(await ann.moveTo(39, 18)).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(shops.current(ann.self().id as EntityId)).toBeUndefined();
  expect(ann.heard().some((l) => l.text === "Penhallow: Counter's closed. Come back at the break.")).toBe(true);
  const onlooker = players[4]!;
  await toCall(world, 1, 1);
  inventory.give(onlooker.self().id as EntityId, 'crate-night:bronze_bell', 1);
  expect(await onlooker.moveTo(39, 19)).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(shops.current(onlooker.self().id as EntityId)).toBeUndefined();
  expect(await onlooker.intent('shops:sell', { slot: 0, count: 1 })).toEqual({ ok: false, code: 'no_shop_open' });
});
