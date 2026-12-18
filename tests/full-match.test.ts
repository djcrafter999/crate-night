import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';
import { startMatch, untilPhase } from './support/hall.ts';
import { expectedValue, fixedCeiling, neverBid, playMatch } from './support/strategies.ts';

for (const seed of [1, 7]) {
  scenario(`a whole M2 match with four bot strategies follows R6 and adds up (seed ${seed})`, async (t) => {
    const world = await t.startGame(game, { seed });
    const inventory = world.server.modules.use('inventory');
    const auction = world.server.modules.use('auction');
    const players = await Promise.all(['p1', 'p2', 'p3', 'p4'].map((n) => world.bot(n, { history: 1_000_000 })));
    await startMatch(world, players);
    const strategies = [neverBid(), fixedCeiling(40), expectedValue(1, true, true), expectedValue(0.8)];
    const ledgers = await playMatch(
      world,
      players.map((bot, i) => ({ bot, strategy: strategies[i]! })),
    );
    await untilPhase(world, 'closing');
    await world.advance({ ticks: 2 });
    const closing = players[0]!.events().find((e) => e.name === 'auction:closing')?.data as {
      winners: string[];
      standings: { name: string; coin: number; lots: number }[];
    };
    const lines: string[] = [];
    for (const [i, b] of players.entries()) {
      const name = b.self().name!;
      const l = ledgers.get(name)!;
      const coin = inventory.currency(b.self().id as EntityId);
      lines.push(`${name} (${strategies[i]!.name}): ${coin} coin, ${l.won} lots, paid ${l.paid}, sold ${l.sold}`);
      // Final coin = 300 - prices paid (with any duty) + sale proceeds + strongbox payouts.
      expect(coin, name).toBe(300 - l.paid + l.sold + (l.boxes ?? 0) + (l.sets ?? 0));
      expect(closing.standings.find((s) => s.name === name)).toEqual({ name, coin, lots: l.won });
    }
    console.log(`seed ${seed}: winners ${closing.winners.join(', ')}\n  ${lines.join('\n  ')}`);
    // R6: the full running order, the Last Lot included.
    const order = players[0]!
      .events()
      .filter((e) => e.name === 'auction:phase')
      .map((e) => (e.data as { phase: string }).phase)
      .filter((p, i, all) => p !== all[i - 1] && !['call', 'clock', 'reveal'].includes(p));
    expect(order).toEqual([
      'gathering',
      ...['preview', 'sell_break', 'preview', 'sell_break', 'preview', 'sell_break', 'preview', 'sell_break', 'preview'],
      'last_preview',
      'sealed_bid',
      'last_reveal',
      'last_call',
      'closing',
    ]);
    // The inspecting bot inspected in every Preview, the Last Lot's too.
    expect(players[2]!.events().filter((e) => e.name === 'auction:inspect').length).toBe(6);
    // The Last Lot was decided by sealed bids (the fixed-40 bot always bids).
    const last = players[0]!.events().find((e) => e.name === 'auction:reveal' && (e.data as { round: number }).round === 6)?.data as { winner: string | null; bids: { name: string }[] };
    expect(last.winner).not.toBeNull();
    expect(last.bids.map((b) => b.name)).toContain('p2');
    // The never-bid bot ends with exactly 300.
    expect(inventory.currency(players[0]!.self().id as EntityId)).toBe(300);
    expect(ledgers.get('p1')).toEqual({ paid: 0, sold: 0, won: 0 });
    // Somebody bought something, and every lot was decided.
    expect([...ledgers.values()].reduce((n, l) => n + l.won, 0)).toBeGreaterThan(5);
    expect(auction.match()?.phase).toBe('closing');
  }, 120_000);
}
