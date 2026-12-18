import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { type BestNight, type LogbookView, withNights } from '../modules/logbook/shared.ts';
import { game } from './support/game-copy.ts';
import { type Bot, bots, sign, untilPhase } from './support/hall.ts';

test('R40: the board keeps the 10 highest, an earlier night first on a tie', () => {
  let board: BestNight[] = [];
  for (let m = 1; m <= 12; m++) board = withNights(board, [{ name: `n${m}`, coin: m === 12 ? 400 : 100 + 20 * m, match: m }]);
  expect(board.map((b) => b.match)).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
  board = withNights(board, [{ name: 'tie', coin: 400, match: 13 }]);
  expect(board.slice(0, 2).map((b) => b.name)).toEqual(['n12', 'tie']);
});

scenario('R40: 12 matches, one with regulars, leave the top 10 in order on the board, and it survives a restart', async (t) => {
  const world = await t.startGame(game, { seed: 21 });
  const logbook = world.server.modules.use('logbook');
  // Matches 1 to 11 close with known totals (one seat each; matches 4 and 9 with two).
  const coins: Record<number, { name: string; coin: number }[]> = {};
  for (let m = 1; m <= 11; m++) {
    coins[m] = [{ name: `night${m}`, coin: 200 + 17 * ((m * 7) % 11) }];
    if (m === 4 || m === 9) coins[m]!.push({ name: `pair${m}`, coin: 295 });
    expect(logbook.closeNight(coins[m]!)).toBe(m);
  }
  // Match 12 is a real one: two players and two regulars, nobody bids, both humans end on 300.
  const players = await bots(world, 2);
  await sign(players[0]!, 0, world);
  await sign(players[1]!, 1, world);
  await world.advance({ seconds: 82 });
  expect(world.server.modules.use('auction').match()!.seatViews.length).toBe(4);
  await untilPhase(world, 'closing', undefined, undefined, 60000);
  await world.advance({ ticks: 3 });

  const all = [...Object.entries(coins).flatMap(([m, seats]) => seats.map((s) => ({ ...s, match: Number(m) }))), { name: 'p1', coin: 300, match: 12 }, { name: 'p2', coin: 300, match: 12 }];
  const expected = all.sort((a, b) => b.coin - a.coin || a.match - b.match).slice(0, 10);
  expect(logbook.bestNights()).toEqual(expected);
  expect(expected.some((b) => b.match === 12)).toBe(true);

  // The board is what the notice board's panel shows.
  const p1 = players[0] as Bot;
  expect(await p1.intent('logbook:open', {})).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect((p1.events().filter((e) => e.name === 'logbook:show').at(-1)!.data as LogbookView).best).toEqual(expected);

  world.restart();
  expect(world.server.modules.use('logbook').bestNights()).toEqual(expected);
  expect(world.server.modules.use('logbook').closeNight([])).toBe(13);
}, 180_000);
