import type { EntityId } from '@flagstone-engine/schema';
import type { ScenarioContext } from '@flagstone-engine/testkit';
import { type BalanceMatch } from './balance-summary.ts';
import { gameWith } from './game-copy.ts';
import { startMatch, untilPhase } from './hall.ts';
import { expectedValue, fixedCeiling, neverBid, playMatch, setChaser, type Strategy } from './strategies.ts';

/**
 * The balance runner's strategies by short name (#59). `regular` is not a
 * bot: each one leaves a seat for the regulars (R3), who fill a table of 2
 * or 3 signed players up to 4.
 */
export const STRATEGIES: Readonly<Record<string, () => Strategy>> = {
  never: neverBid,
  ev: () => expectedValue(1),
  inspect: () => expectedValue(1, true, true),
  cautious: () => expectedValue(0.8),
  ev90: () => expectedValue(0.9),
  inspect90: () => expectedValue(0.9, true, true),
  sets: setChaser,
  fixed40: () => fixedCeiling(40),
};

/**
 * The game for a mix. With `regular` seats the regulars come after 5 s
 * instead of 60, so the match starts soon after the bots sign; matches
 * themselves keep the shipped timings. `config` adds auction config
 * entries (`stake: 200, lotsPerRound: 3`) to try a tuning.
 */
export const balanceGame = (mix: readonly string[], config = ''): string =>
  gameWith(`{ ${[mix.includes('regular') ? 'regularsAfterMs: 5000' : '', config].filter((s) => s !== '').join(', ')} }`);

/**
 * Plays one whole match on simulated time: one bot per strategy name in
 * `mix`, signed at table A in that order, and the regulars in the seats
 * left by `regular` entries. Returns every seat's final coin from the
 * Closing standings.
 */
export async function balanceMatch(t: ScenarioContext, game: string, seed: number, mix: readonly string[]): Promise<BalanceMatch> {
  const names = mix.filter((m) => m !== 'regular');
  const regulars = mix.length - names.length;
  if (regulars > 0 && (names.length < 2 || names.length > 3 || mix.length !== 4)) throw new Error('regulars only fill a 4-seat table of 2 or 3 bots (R3)');
  for (const n of names) if (STRATEGIES[n] === undefined) throw new Error(`unknown strategy ${n}; known: ${Object.keys(STRATEGIES).join(', ')}, regular`);
  const world = await t.startGame(game, { seed });
  const inventory = world.server.modules.use('inventory');
  const players = await Promise.all(names.map((_, i) => world.bot(`p${i + 1}`, { history: 1_000_000 })));
  await startMatch(world, players);
  const strategies = names.map((n) => STRATEGIES[n]!());
  const ledgers = await playMatch(
    world,
    players.map((bot, i) => ({ bot, strategy: strategies[i]! })),
  );
  await untilPhase(world, 'closing');
  await world.advance({ ticks: 2 });
  const events = players[0]!.events();
  const closing = events.find((e) => e.name === 'auction:closing')?.data as { winners: string[]; standings: { name: string; coin: number }[] };
  const byName = new Map(players.map((b, i) => [b.self().name!, names[i]!]));
  const seats = closing.standings.map((s) => ({
    strategy: byName.get(s.name) ?? `regular ${s.name}`,
    coin: byName.has(s.name) ? inventory.currency(players.find((b) => b.self().name === s.name)!.self().id as EntityId) : s.coin,
    won: closing.winners.includes(s.name),
    ...(ledgers.get(s.name)?.setsSold?.length ? { sets: ledgers.get(s.name)!.setsSold!.length, setCoin: ledgers.get(s.name)!.sets ?? 0 } : {}),
  }));
  const reveals = new Map<string, { winner: string | null }>();
  for (const e of events) {
    if (e.name !== 'auction:reveal') continue;
    const r = e.data as { round: number; lot: number; winner: string | null };
    reveals.set(`${r.round}/${r.lot}`, r);
  }
  return { seed, seats, lots: reveals.size, passed: [...reveals.values()].filter((r) => r.winner === null).length };
}

export { type BalanceMatch, type SeatResult, summarize, summaryMarkdown } from './balance-summary.ts';
