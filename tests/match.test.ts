import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { decideWinners } from '../modules/auction/match.ts';
import { game } from './support/game-copy.ts';
import { bots, startMatch, untilPhase } from './support/hall.ts';

scenario('R5: a seat starts the match with exactly 300 coin and an empty bag', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const players = await bots(world, 4);
  const ann = players[0]!.self().id as EntityId;
  inventory.addCurrency(ann, 50);
  inventory.give(ann, 'crate-night:gold_bar', 1);
  inventory.give(ann, 'crate-night:wool_bale', 2);
  inventory.addCurrency(players[1]!.self().id as EntityId, 900);
  await startMatch(world, players);
  for (const b of players) {
    const id = b.self().id as EntityId;
    expect(inventory.currency(id)).toBe(300);
    expect(inventory.count(id, 'crate-night:gold_bar') + inventory.count(id, 'crate-night:wool_bale')).toBe(0);
  }
});

scenario('R6: with no bidding the phases follow the full order with its timings, to the tick', async (t) => {
  const world = await t.startGame(game);
  const players = await bots(world, 4);
  await startMatch(world, players);
  await untilPhase(world, 'closing');
  await world.advance({ ticks: 5 });
  const phases = players[0]!
    .events()
    .filter((e) => e.name === 'auction:phase')
    .map((e) => e.data as { phase: string; round: number; lot: number; at: number; endsAt: number | null });
  // The order: Gathering; per round a Preview and 4 lots of Call and Reveal (passed in); Sell breaks; the Last Lot; Last Call; Closing.
  const expected: [string, number, number, number][] = [['gathering', 0, 0, 20]];
  for (let round = 1; round <= 5; round++) {
    expected.push(['preview', round, 0, 25]);
    for (let lot = 1; lot <= 4; lot++) expected.push(['call', round, lot, 3], ['reveal', round, lot, 5]);
    if (round < 5) expected.push(['sell_break', round, 0, 40]);
  }
  expected.push(['last_preview', 6, 0, 20], ['sealed_bid', 6, 1, 15], ['last_reveal', 6, 1, 8], ['last_call', 6, 0, 40], ['closing', 6, 0, 15]);
  expect(phases.map((p) => [p.phase, p.round, p.lot])).toEqual(expected.map(([p, r, l]) => [p, r, l]));
  for (const [i, p] of phases.entries()) {
    const seconds = expected[i]![3];
    expect(p.endsAt! - p.at, `${p.phase} ${p.round}.${p.lot}`).toBe(seconds * 20);
    const next = phases[i + 1];
    if (next !== undefined) expect(next.at, `${next.phase} starts when ${p.phase} ends`).toBe(p.endsAt);
  }
  // After Closing the match is over and every seat is back on the quay beside table A (R6).
  await world.advance({ seconds: 16 });
  expect(world.server.modules.use('auction').match()).toBeNull();
  for (const b of players) {
    expect(b.mapId()).toBe('crate-night:quay');
    expect(Math.abs(b.self().x - 11) + Math.abs(b.self().y - 10)).toBeLessThanOrEqual(4);
  }
});

scenario('R7: the most coin wins and leftover cargo is gone after Closing', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await untilPhase(world, 'last_call');
  const [ann, bram] = players.map((b) => b.self().id as EntityId);
  inventory.addCurrency(bram!, 25);
  inventory.give(ann!, 'crate-night:gold_bar', 1); // unsold: worth nothing at Closing
  await untilPhase(world, 'closing');
  await world.advance({ ticks: 2 });
  const closing = players[2]!.events().find((e) => e.name === 'auction:closing')?.data as { winners: string[] };
  expect(closing.winners).toEqual(['p2']);
  expect(players[2]!.heard().some((l) => l.channel === 'system' && l.text.includes('p2 takes the night with 325 coin'))).toBe(true);
  expect(inventory.count(ann!, 'crate-night:gold_bar')).toBe(0);
});

test('R7: equal coin goes to more lots won; equal both is a shared win', () => {
  const a = { name: 'a', coin: 400, lotsWon: 3 };
  const b = { name: 'b', coin: 400, lotsWon: 5 };
  const c = { name: 'c', coin: 380, lotsWon: 9 };
  expect(decideWinners([a, b, c])).toEqual([b]);
  const d = { name: 'd', coin: 400, lotsWon: 5 };
  expect(decideWinners([a, b, c, d])).toEqual([b, d]);
  expect(decideWinners([c])).toEqual([c]);
});
