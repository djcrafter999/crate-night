import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { gameWith } from './support/game-copy.ts';
import { bots, clockEvents, startMatch, stepOn, toCall, untilPhase } from './support/hall.ts';

scenario('R31: after leaving, the bot is on the quay, its seat in the standings with its coin, out of every later lot', async (t) => {
  const world = await t.startGame(gameWith('{ rounds: 2, lotsPerRound: 2, gatheringMs: 1000, previewMs: 2000, callMs: 1000, revealMs: 500, sellBreakMs: 2000 }'), { seed: 4 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  const [p1, p2, p3, p4] = players;
  await startMatch(world, players);
  // p1 wins lot 1 of round 1, then leaves during its Reveal.
  await toCall(world, 1, 1);
  await stepOn(world, [p1!]);
  await untilPhase(world, 'reveal', 1, 1);
  const coin = auction.match()!.seatViews.find((s) => s.name === 'p1')!.coin;
  expect(coin).toBeLessThan(300);
  expect(await p1!.command('auction-leave')).toMatchObject({ ok: true });
  await world.advance({ ticks: 3 });
  expect(p1!.mapId()).toBe('crate-night:quay');
  expect(p2!.heard().some((l) => l.channel === 'system' && l.text === `p1 has left the hall. Their seat stays at ${coin} coin.`)).toBe(true);
  // Leaving twice is refused: they are not in a match any more.
  expect(await p1!.command('auction-leave')).toMatchObject({ ok: false });
  // The standings keep the seat, with its coin, marked as left.
  const standings = p2!.events().filter((e) => e.name === 'auction:standings').at(-1)!.data as { seats: { name: string; coin: number; away?: string }[] };
  expect(standings.seats.find((s) => s.name === 'p1')).toMatchObject({ coin, away: 'left' });
  // Out of every later lot, even though the others step on.
  for (const [round, lot] of [
    [1, 2],
    [2, 1],
  ] as const) {
    await toCall(world, round, lot);
    await stepOn(world, [p2!, p3!, p4!]);
    await untilPhase(world, 'clock', round, lot);
    await world.advance({ ticks: 2 });
    const first = clockEvents(p2!, round, lot)[0]!;
    expect(first.in, `round ${round} lot ${lot}`).not.toContain('p1');
    expect(first.out, `round ${round} lot ${lot}`).toContain('p1');
    expect(first.in.length).toBeGreaterThanOrEqual(2);
  }
  // It cannot come back in: a teleport to the hall finds no copy for it.
  world.command('teleport p1 21 24 0 crate-night:hall');
  await world.advance({ ticks: 2 });
  expect(p1!.mapId()).toBe('crate-night:quay');
  // At Closing the seat still counts its coin.
  await untilPhase(world, 'closing');
  await world.advance({ ticks: 2 });
  const closing = p2!.events().filter((e) => e.name === 'auction:closing').at(-1)!.data as { standings: { name: string; coin: number }[] };
  expect(closing.standings.find((s) => s.name === 'p1')!.coin).toBe(coin);
}, 60_000);
