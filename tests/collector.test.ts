import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';
import { type Bot, bots, startMatch, stepOn, toCall, untilPhase } from './support/hall.ts';

const CABIN = ['ship_lantern', 'pocket_watch', 'brass_sextant', 'ship_in_bottle'].map((i) => `crate-night:${i}`);
type CollectorData = { open: boolean; sets: { id: string; pays: number; items: { name: string; held: boolean }[] }[] };
const panels = (b: Bot) => b.events().filter((e) => e.name === 'auction:collector').map((e) => e.data as CollectorData);
const oyelaran = (b: Bot) => b.heard().filter((l) => l.text.startsWith('Oyelaran:')).map((l) => l.text);
const sounds = (b: Bot, id: string) => b.events().filter((e) => e.name === 'audio:play' && (e.data as { id: string }).id === id);

scenario("R34: with the four cabin items and a second pocket watch, a seat sells the Captain's Cabin for 760 and keeps one watch", async (t) => {
  const world = await t.startGame(game, { seed: 2 });
  const inventory = world.server.modules.use('inventory');
  const players = await bots(world, 4);
  await startMatch(world, players);
  const ann = players[0]!;
  const id = ann.self().id as EntityId;
  await untilPhase(world, 'sell_break', 1);
  await world.advance({ ticks: 2 });
  for (const item of CABIN) inventory.give(id, item, 1);
  inventory.give(id, 'crate-night:pocket_watch', 1);
  const coin = inventory.currency(id);
  expect(await ann.moveTo(4, 18)).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  // The panel opens with the set ready, and Oyelaran says so.
  const open = panels(ann).at(-1)!;
  expect(open.open).toBe(true);
  expect(open.sets.map((s) => s.id)).toEqual(expect.arrayContaining(['crate-night:set_cabin', 'crate-night:set_dinner', 'crate-night:set_spice', 'crate-night:set_curios']));
  const cabin = open.sets.find((s) => s.id === 'crate-night:set_cabin')!;
  expect(cabin.pays).toBe(760);
  expect(cabin.items.every((i) => i.held)).toBe(true);
  expect(oyelaran(ann).at(-1)).toMatch(/Captain's Cabin/);
  expect(await ann.intent('auction:sell_set', { set: 'crate-night:set_cabin' })).toEqual({ ok: true });
  expect(inventory.currency(id)).toBe(coin + 760);
  // One of each item went, and nothing else: one watch stays.
  for (const item of CABIN) expect(inventory.count(id, item), item).toBe(item.endsWith('pocket_watch') ? 1 : 0);
  await world.advance({ ticks: 2 });
  expect(sounds(ann, 'crate-night:snd_coin').length).toBe(1);
  expect(oyelaran(ann).at(-1)).toMatch(/Complete|Exquisite/);
  // The panel follows the bag: the watch is still held, the rest are not.
  const after = panels(ann).at(-1)!.sets.find((s) => s.id === 'crate-night:set_cabin')!;
  expect(after.items.filter((i) => i.held).map((i) => i.name)).toEqual(['Pocket watch']);
  // Stepping off the table closes the panel.
  await ann.step('east');
  await world.advance({ ticks: 2 });
  expect(panels(ann).at(-1)!.open).toBe(false);
}, 60_000);

scenario('R34: a seat missing one item of a set is refused, and Oyelaran names what it lacks', async (t) => {
  const world = await t.startGame(game, { seed: 2 });
  const inventory = world.server.modules.use('inventory');
  const players = await bots(world, 4);
  await startMatch(world, players);
  const bram = players[1]!;
  const id = bram.self().id as EntityId;
  await untilPhase(world, 'sell_break', 1);
  await world.advance({ ticks: 2 });
  for (const item of CABIN.slice(0, 3)) inventory.give(id, item, 1);
  const coin = inventory.currency(id);
  expect(await bram.moveTo(4, 17)).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(oyelaran(bram).at(-1)).toMatch(/Captain's Cabin.*ship in a bottle/);
  expect(await bram.intent('auction:sell_set', { set: 'crate-night:set_cabin' })).toEqual({ ok: false, code: 'set_incomplete' });
  expect(inventory.currency(id)).toBe(coin);
  for (const item of CABIN.slice(0, 3)) expect(inventory.count(id, item), item).toBe(1);
}, 60_000);

scenario('R34: the collector does not open during a Clock', async (t) => {
  const world = await t.startGame(game, { seed: 2 });
  const inventory = world.server.modules.use('inventory');
  const players = await bots(world, 4);
  await startMatch(world, players);
  const cole = players[2]!;
  const id = cole.self().id as EntityId;
  for (const item of CABIN) inventory.give(id, item, 1);
  await toCall(world, 1, 1);
  await stepOn(world, players.slice(0, 2));
  await untilPhase(world, 'clock', 1, 1);
  world.command('teleport p3 4 19');
  await world.advance({ ticks: 3 });
  expect([cole.self().x, cole.self().y]).toEqual([4, 19]);
  expect(panels(cole).filter((p) => p.open)).toEqual([]);
  expect(await cole.intent('auction:sell_set', { set: 'crate-night:set_cabin' })).toEqual({ ok: false, code: 'collector_closed' });
  expect(oyelaran(cole).at(-1)).toMatch(/Not while the clock runs|Patience/);
}, 60_000);
