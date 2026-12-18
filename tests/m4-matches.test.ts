import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';
import { startMatch, untilPhase } from './support/hall.ts';
import { expectedValue, fixedCeiling, type Ledger, playMatch, setChaser } from './support/strategies.ts';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

scenario('M4: four-bot matches with twists on 20 seeds reach Closing with coin that adds up, set sales, duty and strongboxes included', async (t) => {
  const totals = { sets: 0, setCoin: 0, duty: 0, boxes: 0, boxCoin: 0, twists: new Map<string, number>() };
  const wins = new Map<string, number>();
  const coins = new Map<string, number[]>();
  for (const seed of SEEDS) {
    const world = await t.startGame(game, { seed });
    const inventory = world.server.modules.use('inventory');
    const auction = world.server.modules.use('auction');
    const players = await Promise.all(['p1', 'p2', 'p3', 'p4'].map((n) => world.bot(n, { history: 1_000_000 })));
    await startMatch(world, players);
    const strategies = [setChaser(), expectedValue(1, true, true), fixedCeiling(40), expectedValue(0.8)];
    const key = auction.matches().at(-1)!.key;
    const ledgers: Map<string, Ledger> = await playMatch(
      world,
      players.map((bot, i) => ({ bot, strategy: strategies[i]! })),
    );
    await untilPhase(world, 'closing');
    await world.advance({ ticks: 2 });
    const closing = players[0]!.events().find((e) => e.name === 'auction:closing')?.data as { winners: string[]; standings: { name: string; coin: number }[] };
    for (const [i, b] of players.entries()) {
      const name = b.self().name!;
      const l = ledgers.get(name)!;
      const coin = inventory.currency(b.self().id as EntityId);
      // Coin = 300 - prices and duty paid + pawn sales + set sales + strongbox payouts.
      expect(coin, `seed ${seed} ${name}`).toBe(300 - l.paid + l.sold + (l.sets ?? 0) + (l.boxes ?? 0));
      expect(closing.standings.find((s) => s.name === name)?.coin, `seed ${seed} ${name}`).toBe(coin);
      totals.sets += l.setsSold?.length ?? 0;
      totals.setCoin += l.sets ?? 0;
      totals.boxCoin += l.boxes ?? 0;
      const label = strategies[i]!.name;
      coins.set(label, [...(coins.get(label) ?? []), coin]);
      if (closing.winners.includes(name)) wins.set(label, (wins.get(label) ?? 0) + 1);
    }
    const reveals = players[0]!.events().filter((e) => e.name === 'auction:reveal').map((e) => e.data as { duty?: number });
    totals.duty += reveals.reduce((n, r) => n + (r.duty ?? 0), 0);
    totals.boxes += players.flatMap((b) => b.heard()).filter((l) => l.text.startsWith('The lock springs open')).length;
    // Rounds 3 to 5 each had a twist, all different.
    const twists = players[0]!
      .events()
      .filter((e) => e.name === 'auction:phase')
      .map((e) => e.data as { round: number; twist: string | null })
      .filter((p, i, all) => p.round !== all[i - 1]?.round && p.round >= 3 && p.round <= 5)
      .map((p) => p.twist!);
    expect(new Set(twists).size, `seed ${seed}`).toBe(3);
    for (const tw of twists) totals.twists.set(tw, (totals.twists.get(tw) ?? 0) + 1);
    expect(auction.match(key)?.phase).toBe('closing');
  }
  const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
  console.log(
    [
      `20 seeds: ${totals.sets} sets sold for ${totals.setCoin} coin, ${totals.duty} coin of Customs Duty, ${totals.boxes} strongboxes opened for ${totals.boxCoin} coin`,
      `twists: ${[...totals.twists].map(([k, v]) => `${k} ${v}`).join(', ')}`,
      ...[...coins].map(([k, v]) => `${k}: average final coin ${avg(v)}, wins ${wins.get(k) ?? 0}`),
    ].join('\n'),
  );
  // Over 20 nights the M4 money paths all turned up.
  expect(totals.duty).toBeGreaterThan(0);
  expect(totals.boxes).toBeGreaterThan(0);
  expect(totals.sets).toBeGreaterThan(0);
}, 900_000);
