import { readdirSync, readFileSync } from 'node:fs';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { stepFrom } from '../modules/auction/clock.ts';
import { AuctionConfigSchema } from '../modules/auction/shared.ts';
import { game, gameWith } from './support/game-copy.ts';
import { type Bot, bots, type ClockData, startMatch, untilPhase } from './support/hall.ts';

/** Two rounds of four lots, quick phases, and regulars after 1 s. */
const CONFIG =
  '{ rounds: 2, gatheringMs: 1000, previewMs: 1000, callMs: 500, revealMs: 500, sellBreakMs: 3000, lastPreviewMs: 1000, sealedBidMs: 1000, lastRevealMs: 1000, lastCallMs: 1000, closingMs: 1000, regularsAfterMs: 1000, countdownMs: 1000 }';
const config = AuctionConfigSchema.parse({});
const read = <T>(path: string): T => JSON.parse(readFileSync(`${game}/${path}`, 'utf8')) as T;

/** Two humans at table A who never bid: the regulars Old Pell and Nan Rook take the other two seats (R3). */
async function withRegulars(world: Parameters<typeof startMatch>[0]): Promise<Bot[]> {
  const humans = await bots(world, 2);
  await startMatch(world, humans);
  return humans;
}
const clocks = (bot: Bot): ClockData[] => bot.events().filter((e) => e.name === 'auction:clock').map((e) => e.data as ClockData);

scenario('R32: Old Pell steps back at the last price before 0.85 x the guide', async (t) => {
  const world = await t.startGame(gameWith(CONFIG), { seed: 11 });
  const auction = world.server.modules.use('auction');
  const [h1] = await withRegulars(world);
  expect(auction.match()!.seatViews.map((s) => s.name)).toEqual(['p1', 'p2', 'Old Pell', 'Nan Rook']);
  let checked = 0;
  for (let round = 1; round <= 2; round++)
    for (let lot = 1; lot <= 4; lot++) {
      await untilPhase(world, 'call', round, lot);
      const hints = auction.lots()[lot - 1]!.hints;
      const origin = auction.lots()[lot - 1]!.origin;
      const ceiling = Math.floor(auction.guide(origin, hints.sizeId)! * 0.85);
      // R18: Pell's coin caps him too.
      const coin = auction.match()!.seatViews.find((s) => s.name === 'Old Pell')!.coin;
      await untilPhase(world, 'reveal', round, lot);
      const lotClocks = clocks(h1!).filter((c) => c.round === round && c.lot === lot);
      const withPell = lotClocks.filter((c) => c.in.includes('Old Pell'));
      if (ceiling < hints.opening) {
        expect(withPell, `round ${round} lot ${lot}: Pell stays out under the opening price`).toEqual([]);
        continue;
      }
      // In the lot at the opening price; still in at the last price whose next step stays within the ceiling.
      expect(withPell.length, `round ${round} lot ${lot}`).toBeGreaterThan(0);
      const last = withPell.at(-1)!;
      if (last.result === 'sold' && last.winner === 'Old Pell') continue; // won before reaching the ceiling
      expect(last.price).toBeLessThanOrEqual(ceiling);
      expect(last.price + stepFrom(config, last.price)).toBeGreaterThan(Math.min(ceiling, coin));
      checked++;
    }
  expect(checked).toBeGreaterThan(0);
}, 120_000);

/** The game with every cargo item replaced in the manifests by a twin: same weight, value and smell, another name. */
function twinGame(): string {
  const items = read<{ id: string; name: string }[]>('content/items/cargo.json');
  const twins = items.map((i) => ({ ...i, id: `twin_${i.id}`, name: `Twin ${i.name}` }));
  const twin = (m: { item: string }) => ({ ...m, item: m.item.replace('crate-night:', 'crate-night:twin_') });
  const files: Record<string, unknown> = { 'content/items/cargo.json': [...items, ...twins] };
  for (const f of readdirSync(`${game}/content/origin`)) {
    const o = read<{ manifest: { item: string }[] }>(`content/origin/${f}`);
    files[`content/origin/${f}`] = { ...o, manifest: o.manifest.map(twin) };
  }
  const q = read<{ manifest: { item: string }[]; always?: { item: string }[] }>('content/quiet_crate/quiet_crate.json');
  files['content/quiet_crate/quiet_crate.json'] = { ...q, manifest: q.manifest.map(twin), always: (q.always ?? []).map(twin) };
  return gameWith(CONFIG, files);
}

/** What the regulars did in a whole match: every clock board, and the Last Lot's bids. */
async function regularsPlay(t: Parameters<Parameters<typeof scenario>[1]>[0], folder: string) {
  const world = await t.startGame(folder, { seed: 12 });
  const [h1] = await withRegulars(world);
  await untilPhase(world, 'closing');
  const reveals = h1!.events().filter((e) => e.name === 'auction:reveal').map((e) => e.data as { contents: { name: string }[]; bids?: unknown });
  return {
    clocks: clocks(h1!).map((c) => [c.round, c.lot, c.price, c.in, c.result, c.winner]),
    bids: reveals.at(-1)?.bids,
    contents: reveals.map((r) => r.contents.map((c) => c.name)),
  };
}

scenario("R32: the regulars never see a lot's contents: other contents behind the same hints, the same decisions", async (t) => {
  const plain = await regularsPlay(t, gameWith(CONFIG));
  const twins = await regularsPlay(t, twinGame());
  // The contents differ (every item is a twin)...
  expect(twins.contents.flat().every((n) => n.startsWith('Twin '))).toBe(true);
  expect(plain.contents.flat().some((n) => n.startsWith('Twin '))).toBe(false);
  // ...and every entry, step back and sealed bid is the same.
  expect(twins.clocks).toEqual(plain.clocks);
  expect(twins.bids).toEqual(plain.bids);
  expect(plain.clocks.some((c) => (c[3] as string[]).length > 0)).toBe(true);
}, 120_000);

scenario('R32: a regular sells everything it holds at a Sell break', async (t) => {
  const world = await t.startGame(gameWith(CONFIG), { seed: 11 });
  const auction = world.server.modules.use('auction');
  const inventory = world.server.modules.use('inventory');
  await withRegulars(world);
  await untilPhase(world, 'reveal', 1, 4);
  await world.advance({ ticks: 2 });
  const regulars = auction.match()!.seatViews.filter((s) => s.name === 'Old Pell' || s.name === 'Nan Rook');
  const bag = (e: EntityId) => (world.server.world.instanceOf(e)?.entities.get(e, Bag)?.slots ?? []).filter((x) => x !== null);
  const holding = regulars.filter((s) => bag(s.entity).length > 0);
  expect(holding.length, 'a regular won a lot in round 1').toBeGreaterThan(0);
  const worth = (e: EntityId) => bag(e).reduce((n, st) => n + (inventory.item(st!.item)?.value ?? 0) * st!.count, 0);
  const before = holding.map((s) => ({ e: s.entity, coin: inventory.currency(s.entity), worth: worth(s.entity) }));
  await untilPhase(world, 'sell_break', 1);
  await world.advance({ ticks: 2 });
  for (const b of before) {
    expect(bag(b.e)).toEqual([]);
    expect(inventory.currency(b.e)).toBe(b.coin + b.worth);
  }
}, 120_000);

scenario('R32: when a regular wins the night Vole says a house-wins line', async (t) => {
  const world = await t.startGame(gameWith(CONFIG), { seed: 11 });
  const auction = world.server.modules.use('auction');
  const inventory = world.server.modules.use('inventory');
  const humans = await withRegulars(world);
  await untilPhase(world, 'last_call');
  // The humans have had a bad night.
  for (const h of humans) inventory.addCurrency(h.self().id as EntityId, -250);
  await untilPhase(world, 'closing');
  await world.advance({ ticks: 2 });
  const lines = read<{ lines: string[] }>('content/banter/banter_house_wins.json').lines;
  const said = humans[0]!.heard().filter((l) => l.channel === 'system' && l.text.startsWith('Vole: ')).at(-1)!.text;
  const winner = [...auction.match()!.seatViews].sort((a, b) => b.coin - a.coin)[0]!;
  expect(['Old Pell', 'Nan Rook']).toContain(winner.name);
  expect(lines.some((l) => said === `Vole: ${l.replace('{winner}', winner.name).replace('{coin}', String(winner.coin))}`), said).toBe(true);
}, 120_000);
