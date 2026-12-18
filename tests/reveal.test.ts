import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { bandOf, fill } from '../modules/auction/reveal.ts';
import { game } from './support/game-copy.ts';
import { type Bot, bots, startMatch, stepOn, toCall, untilPhase } from './support/hall.ts';

interface Reveal {
  lot: number;
  contents: { item: string; count: number; value: number }[];
  value: number;
  price: number;
  profit: number;
  winner: string | null;
  band: string;
}
const reveals = (b: Bot) => b.events().filter((e) => e.name === 'auction:reveal').map((e) => e.data as Reveal);

scenario('R22: after a knock-down every seat gets the contents, value, price and profit, and a line naming winner and price', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const inventory = world.server.modules.use('inventory');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await toCall(world, 1, 1);
  await stepOn(world, [players[2]!]);
  await untilPhase(world, 'reveal', 1, 1);
  await world.advance({ ticks: 2 });
  const lot = auction.lots()[0]!;
  let value = 0;
  for (const [item, n] of lot.contents) value += inventory.item(item)!.value * n;
  for (const b of players) {
    const r = reveals(b).at(-1)!;
    expect(r).toMatchObject({ lot: 1, winner: 'p3', price: lot.hints.opening, value, profit: value - lot.hints.opening });
    expect(new Map(r.contents.map((c) => [c.item, c.count]))).toEqual(lot.contents);
    expect(b.heard().some((l) => l.channel === 'system' && l.text.includes(`knocked down to p3 for ${lot.hints.opening} coin`))).toBe(true);
  }
});

test('R23: profits fall in the bands', () => {
  expect([120, 100, 40, 10, 9, 0, -9, -10, -30, -59, -60, -80].map(bandOf)).toEqual([
    'jackpot', 'jackpot', 'good', 'good', 'wash', 'wash', 'wash', 'loss', 'loss', 'loss', 'disaster', 'disaster',
  ]);
  expect(bandOf(null)).toBe('passed');
  expect(fill('Lot {lot}! {Size} crate, {size}.', { lot: 3, size: 'large' })).toBe('Lot 3! Large crate, large.');
});

/** Wins lot 1 alone, with the lot's contents set so the profit at the opening price is `profit`. */

const BANTER: Record<string, string[]> = {};
import { readdirSync, readFileSync } from 'node:fs';
for (const f of readdirSync(`${game}/content/banter`)) {
  const b = JSON.parse(readFileSync(`${game}/content/banter/${f}`, 'utf8')) as { cue: string; lines: string[] };
  BANTER[b.cue] = b.lines;
}
/** Does a heard line come from a cue's set (placeholders matched loosely)? */
const fromSet = (cue: string, text: string) =>
  (BANTER[cue] ?? []).some((l) => new RegExp(`^Vole: ${l.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '.*')}$`).test(text));

const grid = (opening: number, upTo: number): number[] => {
  const prices = [opening];
  while (prices.at(-1)! < upTo) {
    const p = prices.at(-1)!;
    prices.push(p + (p < 60 ? 2 : p < 150 ? 5 : 10));
  }
  return prices;
};

for (const [profit, band] of [
  [120, 'jackpot'],
  [40, 'good'],
  [0, 'wash'],
  [-30, 'loss'],
  [-80, 'disaster'],
  [null, 'passed'],
] as const) {
  scenario(`R23: a ${profit === null ? 'pass-in' : `profit of ${profit}`} draws a line from the ${band} set`, async (t) => {
    const world = await t.startGame(game, { seed: 9 });
    const auction = world.server.modules.use('auction');
    const inventory = world.server.modules.use('inventory');
    const players = await bots(world, 4);
    await startMatch(world, players);
    const valueOf = (contents: ReadonlyMap<string, number>) => [...contents].reduce((v, [item, n]) => v + inventory.item(item)!.value * n, 0);
    // Find a lot whose value allows the wanted profit: the price paid (value - profit) must be at least the opening.
    let at: { round: number; lot: number; target: number } | null = null;
    for (let round = 1; round <= 5 && at === null; round++) {
      await untilPhase(world, 'preview', round);
      for (const lot of auction.lots()) {
        const value = valueOf(lot.contents);
        const want = profit === null ? lot.hints.opening : value - profit;
        if (want < lot.hints.opening || want > 280) continue;
        // The price the clock can show nearest the wanted one.
        const target = grid(lot.hints.opening, want).reduce((best, p) => (Math.abs(p - want) < Math.abs(best - want) ? p : best));
        if (profit !== null && bandOf(value - target) !== band) continue;
        at = { round, lot: lot.hints.lot, target };
        break;
      }
    }
    if (at === null) throw new Error(`no lot fits a profit of ${profit}`);
    await toCall(world, at.round, at.lot);
    if (profit !== null) {
      // The rival can pay exactly the target and is taken out at the next step (R18); p1 holds and wins at the target.
      const me = players[0]!.self().id as EntityId;
      const rival = players[1]!.self().id as EntityId;
      inventory.addCurrency(rival, at.target - inventory.currency(rival));
      inventory.addCurrency(me, 1000);
      const opening = auction.lots()[at.lot - 1]!.hints.opening;
      await stepOn(world, players.slice(0, at.target > opening ? 2 : 1));
    }
    await untilPhase(world, 'reveal', at.round, at.lot, 3000);
    await world.advance({ ticks: 2 });
    const r = reveals(players[3]!).at(-1)!;
    expect(r.band).toBe(band);
    if (profit !== null) expect([r.winner, r.price]).toEqual(['p1', at.target]);
    const vole = players[3]!.heard().filter((l) => l.channel === 'system' && l.text.startsWith('Vole:')).at(-1)!;
    expect(fromSet(band, vole.text), vole.text).toBe(true);
  }, 60_000);
}

scenario('R24: after each lot every seat sees every seat\'s coin and lots won', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  for (let lot = 1; lot <= 4; lot++) {
    await toCall(world, 1, lot);
    await stepOn(world, [players[lot - 1]!]);
    await untilPhase(world, 'reveal', 1, lot);
    await world.advance({ ticks: 2 });
    const truth = auction.match()!.seatViews.map((s) => ({ name: s.name, coin: s.coin, lots: s.lotsWon }));
    for (const b of players) {
      const shown = b.events().filter((e) => e.name === 'auction:standings').at(-1)!.data as { seats: { name: string; coin: number; lots: number }[] };
      expect(shown.seats.map((s) => ({ name: s.name, coin: s.coin, lots: s.lots }))).toEqual(truth);
    }
    // Back off the pad for the next lot.
    await players[lot - 1]!.step('south');
  }
});
