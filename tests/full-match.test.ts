import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';
import { bots, startMatch, untilPhase } from './support/hall.ts';
import { expectedValue, fixedCeiling, neverBid, playMatch } from './support/strategies.ts';

for (const seed of [1, 7]) {
  scenario(`a whole M1 match with four bot strategies adds up (seed ${seed})`, async (t) => {
    const world = await t.startGame(game, { seed });
    const inventory = world.server.modules.use('inventory');
    const auction = world.server.modules.use('auction');
    const players = await bots(world, 4);
    await startMatch(world, players);
    const strategies = [neverBid(), fixedCeiling(40), expectedValue(1), expectedValue(0.8)];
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
      // Final coin = 300 - prices paid + sale proceeds.
      expect(coin, name).toBe(300 - l.paid + l.sold);
      expect(closing.standings.find((s) => s.name === name)).toEqual({ name, coin, lots: l.won });
    }
    console.log(`seed ${seed}: winners ${closing.winners.join(', ')}\n  ${lines.join('\n  ')}`);
    // The never-bid bot ends with exactly 300.
    expect(inventory.currency(players[0]!.self().id as EntityId)).toBe(300);
    expect(ledgers.get('p1')).toEqual({ paid: 0, sold: 0, won: 0 });
    // Somebody bought something, and every lot was decided.
    expect([...ledgers.values()].reduce((n, l) => n + l.won, 0)).toBeGreaterThan(5);
    expect(auction.match()?.phase).toBe('closing');
  }, 120_000);
}
