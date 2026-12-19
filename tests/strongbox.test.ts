import { readFileSync } from 'node:fs';
import type { EntityId } from '@flagstone-engine/schema';
import { clientContent } from '@flagstone-engine/server';
import { Rng } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import type { StrongboxTable } from '../modules/auction/shared.ts';
import { strongboxOf } from '../modules/auction/strongbox.ts';
import { game } from './support/game-copy.ts';
import { type Bot, bots, startMatch, stepOn, toCall, untilPhase } from './support/hall.ts';

const BOX = 'crate-night:locked_strongbox';
const table = JSON.parse(readFileSync(`${game}/content/strongbox_table/strongbox_table.json`, 'utf8')) as StrongboxTable;
const slotOf = (b: Bot, item: string): number => (b.self().components['inventory:bag'] as { slots: ({ item: string } | null)[] }).slots.findIndex((s) => s?.item === item);

test('R36: the strongbox table is the one in content.md, and 10,000 seeded opens match its weights within 2 percent', () => {
  expect(table.entries).toEqual([
    { coin: 0, weight: 40 },
    { coin: 70, weight: 30 },
    { coin: 220, weight: 20 },
    { coin: 540, weight: 10 },
  ]);
  const box = strongboxOf(new Map([['crate-night:strongbox_table', table]]))!;
  expect(box.average).toBe(119);
  const rng = new Rng(36);
  const counts = new Map<number, number>();
  for (let i = 0; i < 10_000; i++) {
    const coin = box.roll(rng);
    counts.set(coin, (counts.get(coin) ?? 0) + 1);
  }
  for (const e of table.entries) expect(Math.abs((counts.get(e.coin) ?? 0) / 10_000 - e.weight / 100), `${e.coin} coin`).toBeLessThan(0.02);
});

scenario('R36: opening a strongbox during a Clock is refused and the box stays; in a Sell break it goes and pays one of the four payouts', async (t) => {
  const world = await t.startGame(game, { seed: 4 });
  const inventory = world.server.modules.use('inventory');
  const players = await bots(world, 4);
  await startMatch(world, players);
  const ann = players[0]!;
  const id = ann.self().id as EntityId;
  inventory.give(id, BOX, 2);
  await toCall(world, 1, 1);
  await stepOn(world, players.slice(1, 3));
  await untilPhase(world, 'clock', 1, 1);
  const coin = inventory.currency(id);
  expect(await ann.intent('inventory:use', { bag: slotOf(ann, BOX) })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(inventory.count(id, BOX)).toBe(2);
  expect(inventory.currency(id)).toBe(coin);
  expect(ann.heard().at(-1)?.text).toMatch(/will not open here/);
  // In the Sell break: one box goes, and the coin goes up by one of the payouts.
  await untilPhase(world, 'sell_break', 1);
  await world.advance({ ticks: 2 });
  const before = inventory.currency(id);
  expect(await ann.intent('inventory:use', { bag: slotOf(ann, BOX) })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(inventory.count(id, BOX)).toBe(1);
  const paid = inventory.currency(id) - before;
  expect([0, 70, 220, 540]).toContain(paid);
  expect(ann.heard().at(-1)?.text).toMatch(paid === 0 ? /empty box/ : new RegExp(`${paid} coin inside`));
}, 60_000);

scenario('R36: the strongbox table never reaches the browser, and the pawnbroker will not buy a strongbox', async (t) => {
  const world = await t.startGame(game);
  const { modules, project } = world.server;
  expect(modules.serverOnlyContent).toContain('strongbox_table');
  const sent = JSON.stringify(clientContent(project, 0, modules.contentTypes, modules.serverOnlyContent));
  expect(sent).toContain('locked_strongbox'); // the item itself is public
  expect(sent).not.toContain('strongbox_table');
  expect(world.server.modules.use('shops').offer('crate-night:pawnbroker', BOX)).toBeUndefined();
});
