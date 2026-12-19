import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { type BalanceMatch, balanceGame, balanceMatch } from './support/balance.ts';

/**
 * #83: bidding beats sitting out. M1's table (a never-bid seat, a
 * fixed-40 bidder, the inspecting expected-value reader and a cautious
 * 0.8 reader) on 20 seeds, with the M6 economy (docs/balance.md).
 */
scenario('#83: across 20 seeds the expected-value readers end above the seat that never bids, which wins at most one night', async (t) => {
  const mix = ['never', 'fixed40', 'inspect', 'cautious'];
  const game = balanceGame(mix);
  const nights: BalanceMatch[] = [];
  for (let seed = 1; seed <= 20; seed++) nights.push(await balanceMatch(t, game, seed, mix));
  const average = (strategy: string) => nights.reduce((n, m) => n + m.seats.find((s) => s.strategy === strategy)!.coin, 0) / nights.length;
  const neverWon = nights.filter((m) => m.seats.some((s) => s.strategy === 'never' && s.won)).map((m) => m.seed);
  console.log(`never ${average('never')}, inspect ${average('inspect')}, cautious ${average('cautious')}; never won on seeds [${neverWon.join(', ')}]`);
  expect(average('never')).toBe(300);
  expect(average('inspect')).toBeGreaterThan(average('never') * 1.5);
  expect(average('cautious')).toBeGreaterThan(average('never') * 1.5);
  // A night when every bidder's crates disappoint can still go to the seat that sat out (about 1 in 25 over 400 nights).
  expect(neverWon.length).toBeLessThanOrEqual(1);
}, 600_000);
