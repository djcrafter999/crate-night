import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';
import { bots, sign, untilPhase } from './support/hall.ts';

const TICKS_PER_S = 20;

for (const [humans, regulars] of [
  [2, ['Old Pell', 'Nan Rook']],
  [3, ['Old Pell']],
] as const) {
  scenario(`R3: ${humans} players signed for 60 s get a match with ${regulars.length} regular${regulars.length > 1 ? 's' : ''}`, async (t) => {
    const world = await t.startGame(game, { seed: 1 });
    const auction = world.server.modules.use('auction');
    const players = await bots(world, humans);
    // The 60 s count from the moment two are signed.
    await sign(players[0]!, 0, world);
    await sign(players[1]!, 1, world);
    await world.advance({ ticks: 1 });
    const signedAt = world.tick;
    if (players[2] !== undefined) await sign(players[2], 2, world);
    // No countdown and no regulars for 60 s...
    await world.advance({ ticks: signedAt + 60 * TICKS_PER_S - 2 - world.tick });
    expect(auction.table().startsAt).toBeNull();
    expect(auction.table().regulars).toEqual([]);
    // ...then the regulars take the empty seats, in seating order, and the 20 s countdown starts.
    await world.advance({ ticks: 2 });
    expect(auction.table().regulars).toEqual(regulars);
    expect(Math.abs((auction.table().startsAt ?? 0) - signedAt - 80 * TICKS_PER_S)).toBeLessThanOrEqual(2);
    const shown = players[0]!.events().filter((e) => e.name === 'auction:table').at(-1)?.data as { regulars: string[] };
    expect(shown.regulars).toEqual(regulars);
    await world.advance({ seconds: 21 });
    const m = auction.match()!;
    expect(m.seatViews.map((s) => s.name)).toEqual([...players.map((b) => b.self().name), ...regulars]);
    expect(m.seatViews.map((s) => s.coin)).toEqual(m.seatViews.map(() => 300));
    // The regulars' figures stand in their booths, behind the humans' booths.
    await world.advance({ ticks: 3 });
    for (const [i, name] of regulars.entries()) {
      const fig = players[0]!.find(name);
      expect(fig, name).toBeDefined();
      expect([fig!.x, fig!.y]).toEqual([14 + 2 * (humans + i), 10]);
    }
    // The match plays through to Closing with every seat in the standings (milestones.md, M3).
    await untilPhase(world, 'closing', undefined, undefined, 40_000);
    await world.advance({ ticks: 2 });
    const closing = players[0]!.events().find((e) => e.name === 'auction:closing')?.data as { standings: { name: string }[] };
    expect(closing.standings.map((s) => s.name).sort()).toEqual([...players.map((b) => b.self().name!), ...regulars].sort());
  }, 120_000);
}

scenario('R3: a human who signs during the regulars\' countdown takes a regular\'s seat', async (t) => {
  const world = await t.startGame(game, { seed: 1 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  for (const [i, b] of players.slice(0, 2).entries()) await sign(b, i, world);
  await world.advance({ seconds: 61 });
  expect(auction.table().regulars).toEqual(['Old Pell', 'Nan Rook']);
  const startsAt = auction.table().startsAt;
  // A third player signs: Nan Rook gives up her seat; the countdown runs on.
  await sign(players[2]!, 2, world);
  await world.advance({ ticks: 1 });
  expect(auction.table().regulars).toEqual(['Old Pell']);
  expect(auction.table().startsAt).toBe(startsAt);
  // A fourth: no regulars at all, and the same countdown.
  await sign(players[3]!, 3, world);
  await world.advance({ ticks: 1 });
  expect(auction.table().regulars).toEqual([]);
  expect(auction.table().startsAt).toBe(startsAt);
  await world.advance({ ticks: (startsAt ?? 0) - world.tick + 1 });
  expect(auction.match()!.seatViews.map((s) => s.name)).toEqual(['p1', 'p2', 'p3', 'p4']);
}, 60_000);

scenario('R3: the regulars\' countdown stops if only one player is left signed', async (t) => {
  const world = await t.startGame(game, { seed: 1 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 2);
  for (const [i, b] of players.entries()) await sign(b, i, world);
  await world.advance({ seconds: 61 });
  expect(auction.table().startsAt).not.toBeNull();
  await players[1]!.step('south');
  await world.advance({ ticks: 6 });
  expect(auction.table().signed).toHaveLength(1);
  expect(auction.table().startsAt).toBeNull();
  expect(auction.table().regulars).toEqual([]);
  await world.advance({ seconds: 30 });
  expect(auction.match()).toBeNull();
}, 60_000);
