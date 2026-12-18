import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { dutyOn } from '../modules/auction/match.ts';
import { gameWith } from './support/game-copy.ts';
import { bots, clockEvents, startMatch, stepOff, stepOn, toCall, untilPhase } from './support/hall.ts';

/** Three short rounds whose round 3 always has this twist: every twist file is made into it. */
const withTwist = (effect: string, extra = '') =>
  gameWith(
    `{ rounds: 3, lotsPerRound: ${extra === '' ? 4 : 1}, gatheringMs: 500, previewMs: 1000, callMs: 500, revealMs: 500, sellBreakMs: 500${extra} }`,
    Object.fromEntries(
      ['fast_clock', 'open_lid', 'damp_hold', 'customs_duty'].map((id, i) => [`content/twist/twist_${id}.json`, { name: `${effect} ${i}`, effect, line: 'A test twist.' }]),
    ),
  );

scenario('R35, Fast Clock: in its round the clock steps every 350 ms (7 ticks); in other rounds every 500 ms', async (t) => {
  const world = await t.startGame(withTwist('fast_clock'), { seed: 3 });
  const players = await bots(world, 4);
  await startMatch(world, players);
  // Two seats bid for 3 s, then one steps off and the other takes the lot cheaply.
  const gaps = async (round: number, pair: number) => {
    const two = players.slice(pair, pair + 2);
    await toCall(world, round, 1);
    await stepOn(world, two);
    await untilPhase(world, 'clock', round, 1);
    await world.advance({ seconds: 3 });
    await stepOff(world, two.slice(1));
    const at = clockEvents(players[0]!, round, 1).map((c) => c.nextAt).filter((n): n is number => n !== null);
    return new Set(at.slice(1).map((n, i) => n - at[i]!));
  };
  expect(await gaps(1, 0)).toEqual(new Set([10]));
  expect(await gaps(3, 2)).toEqual(new Set([7]));
  // The quicker tick sounds only in the Fast Clock round.
  const ticks = (id: string) => players[0]!.events().filter((e) => e.name === 'audio:play' && (e.data as { id: string }).id === id).length;
  expect(ticks('crate-night:snd_tick')).toBeGreaterThan(0);
  expect(ticks('crate-night:snd_tick_fast')).toBeGreaterThan(0);
}, 60_000);

scenario('R35, Open Lid: each lot of its round names one item drawn from its contents; other rounds name none', async (t) => {
  const world = await t.startGame(withTwist('open_lid'), { seed: 5 });
  const inventory = world.server.modules.use('inventory');
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await untilPhase(world, 'preview', 1);
  expect(auction.lots().every((l) => l.hints.peek === undefined)).toBe(true);
  await untilPhase(world, 'preview', 3);
  await world.advance({ ticks: 1 });
  const lots = auction.lots();
  expect(lots).toHaveLength(4);
  for (const lot of lots) expect([...lot.contents.keys()].map((i) => inventory.item(i)!.name)).toContain(lot.hints.peek);
  // The seats see it with the hints, and on the crates' cards.
  const shown = players[0]!.events().filter((e) => e.name === 'auction:lots').at(-1)!.data as { round: number; lots: { peek?: string }[] };
  expect(shown.round).toBe(3);
  expect(shown.lots.map((l) => l.peek)).toEqual(lots.map((l) => l.hints.peek));
}, 60_000);

scenario('R35, Damp Hold: every smell of its round reads "damp"', async (t) => {
  const world = await t.startGame(withTwist('damp_hold'), { seed: 6 });
  const players = await bots(world, 4);
  await startMatch(world, players);
  await untilPhase(world, 'preview', 3);
  await world.advance({ ticks: 1 });
  const shown = players[0]!
    .events()
    .filter((e) => e.name === 'auction:lots')
    .map((e) => e.data as { round: number; lots: { smell: string }[] });
  expect(shown.find((s) => s.round === 3)!.lots.map((l) => l.smell)).toEqual(['damp', 'damp', 'damp', 'damp']);
  expect(shown.filter((s) => s.round < 3).flatMap((s) => s.lots).some((l) => l.smell === 'damp')).toBe(false);
}, 60_000);

test('R35, Customs Duty: a tenth, rounded up: a 45 coin knock-down costs 50', () => {
  expect(45 + dutyOn(45)).toBe(50);
  expect(dutyOn(40)).toBe(4);
  expect(dutyOn(41)).toBe(5);
});

scenario('R35, R18: under Customs Duty a seat with 52 coin is out before the price shows 48, and the winner pays the duty', async (t) => {
  const world = await t.startGame(withTwist('customs_duty', ', stepMs: 500'), { seed: 2 });
  const inventory = world.server.modules.use('inventory');
  const players = await bots(world, 4);
  const [p1, p2] = players;
  await startMatch(world, players);
  await toCall(world, 3, 1);
  const id2 = p2!.self().id as EntityId;
  inventory.addCurrency(id2, 52 - inventory.currency(id2));
  const before = inventory.currency(p1!.self().id as EntityId);
  await stepOn(world, [p1!, p2!]);
  await untilPhase(world, 'reveal', 3, 1);
  await world.advance({ ticks: 2 });
  const clock = clockEvents(p1!, 3, 1);
  // 46 + 5 duty = 51 is within 52; 48 + 5 = 53 is not: p2 is out before 48 shows, and p1 wins at 46.
  expect(clock.some((c) => c.price === 46 && c.in.includes('p2'))).toBe(true);
  expect(clock.some((c) => c.price >= 48)).toBe(false);
  expect(clock.at(-1)).toMatchObject({ result: 'sold', winner: 'p1', price: 46 });
  expect(inventory.currency(p1!.self().id as EntityId)).toBe(before - 51);
  const reveal = p1!.events().find((e) => e.name === 'auction:reveal' && (e.data as { round: number }).round === 3)!.data as { price: number; duty?: number };
  expect(reveal).toMatchObject({ price: 46, duty: 5 });
  expect(p1!.heard().some((l) => l.text.includes('for 46 coin plus 5 duty'))).toBe(true);
}, 60_000);
