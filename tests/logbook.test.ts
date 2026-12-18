import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type { LogbookRecord } from '../modules/logbook/shared.ts';
import { gameWith } from './support/game-copy.ts';
import { type Bot, bots, startMatch, stepOn, toCall, untilPhase } from './support/hall.ts';

/** One round of one lot, then the Last Lot and Closing, quickly. */
const QUICK = gameWith(
  '{ rounds: 1, lotsPerRound: 1, gatheringMs: 500, previewMs: 500, callMs: 500, revealMs: 500, lastPreviewMs: 500, sealedBidMs: 500, lastRevealMs: 500, lastCallMs: 2000, closingMs: 1000, abandonMs: 2000 }',
);
/** The same with a Last Call longer than the engine's linger time (10 s), so a seat that drops in round 1 is gone by Closing. */
const LONG_LAST_CALL = gameWith(
  '{ rounds: 1, lotsPerRound: 1, gatheringMs: 500, previewMs: 500, callMs: 500, revealMs: 500, lastPreviewMs: 500, sealedBidMs: 500, lastRevealMs: 500, lastCallMs: 12000, closingMs: 1000, abandonMs: 2000 }',
);
const recordOf = (b: Bot) => b.self().components['logbook:record'] as LogbookRecord | undefined;

scenario('R38: after a won match the record shows 1 match, 1 win, the final coin and the best lot profit; the others a match and no win', async (t) => {
  const world = await t.startGame(QUICK, { seed: 3 });
  const inventory = world.server.modules.use('inventory');
  const players = await bots(world, 4);
  const [p1] = players as [Bot];
  await startMatch(world, players);
  // p1 alone enters lot 1 and takes it at the opening price.
  await toCall(world, 1, 1);
  await stepOn(world, [p1]);
  await untilPhase(world, 'reveal', 1, 1);
  await world.advance({ ticks: 2 });
  const reveal = p1.events().find((e) => e.name === 'auction:reveal')!.data as { winner: string; profit: number };
  expect(reveal.winner).toBe('p1');
  // In Last Call p1 comes into money (as from a sale) and ends the night richest.
  await untilPhase(world, 'last_call');
  inventory.addCurrency(p1.self().id as EntityId, 100);
  const coin = inventory.currency(p1.self().id as EntityId);
  await untilPhase(world, 'closing');
  await world.advance({ ticks: 3 });
  expect(recordOf(p1)).toEqual({ matches: 1, wins: 1, bestNight: coin, bestLot: reveal.profit, sets: {}, notes: [], ledgerRead: false, title: null });
  for (const b of players.slice(1)) expect(recordOf(b), b.self().name).toMatchObject({ matches: 1, wins: 0, bestNight: 300, bestLot: null });
  // The record survives a server restart.
  world.restart();
  const back = await world.bot('p1');
  await world.advance({ ticks: 2 });
  expect(recordOf(back)).toMatchObject({ matches: 1, wins: 1, bestNight: coin, bestLot: reveal.profit });
}, 60_000);

scenario('R38: a shared win counts as a win for every winner, and a second match adds to the record', async (t) => {
  const world = await t.startGame(QUICK, { seed: 4 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  for (let n = 1; n <= 2; n++) {
    // Nobody bids: all four end on 300 with no lots, and share the night.
    await startMatch(world, players);
    const key = auction.matches().at(-1)!.key;
    await untilPhase(world, 'closing');
    await world.advance({ ticks: 3 });
    for (const b of players) expect(recordOf(b), `${b.self().name} after match ${n}`).toMatchObject({ matches: n, wins: n, bestNight: 300 });
    for (let i = 0; i < 2000 && auction.match(key) !== null; i++) await world.advance({ ticks: 1 });
    await world.advance({ ticks: 3 });
  }
}, 60_000);

scenario('R31, R38: a seat that used /leave adds nothing to its record', async (t) => {
  const world = await t.startGame(QUICK, { seed: 5 });
  const players = await bots(world, 4);
  const [p1, p2] = players as [Bot, Bot];
  await startMatch(world, players);
  await untilPhase(world, 'preview', 1);
  expect(await p1.command('auction-leave')).toMatchObject({ ok: true });
  await untilPhase(world, 'closing');
  await world.advance({ ticks: 3 });
  expect(recordOf(p1)?.matches ?? 0).toBe(0);
  expect(recordOf(p2)?.matches).toBe(1);
}, 60_000);

scenario('R30, R38: a match ended early, with nobody connected, adds nothing; a seat gone at Closing gets its match at its next login', async (t) => {
  const world = await t.startGame(LONG_LAST_CALL, { seed: 6 });
  const auction = world.server.modules.use('auction');
  const logbook = world.server.modules.use('logbook');
  const players = await bots(world, 4);
  const character = (b: Bot) => world.server.players().find((p) => p.name === b.self().name)!;
  const ids = players.map((b) => `char:${character(b).characterId}`);
  await startMatch(world, players);
  await untilPhase(world, 'preview', 1);
  for (const b of players) b.close();
  // Gone for good after the engine's linger time, and the match ends after abandonMs.
  for (let i = 0; i < 2000 && auction.matches().length > 0; i++) await world.advance({ ticks: 1 });
  expect(auction.matches()).toEqual([]);
  for (const id of ids) expect(logbook.record(id).matches, id).toBe(0);

  // Next match: p1 drops out mid-match and is gone at Closing; the match still closes for the other three.
  const again = await Promise.all(['p1', 'p2', 'p3', 'p4'].map((n) => world.bot(n)));
  await world.advance({ ticks: 3 });
  await startMatch(world, again);
  const p1 = `char:${character(again[0]!).characterId}`;
  await untilPhase(world, 'preview', 1);
  again[0]!.close();
  await untilPhase(world, 'closing');
  await world.advance({ ticks: 3 });
  expect(world.server.players().some((p) => p.name === 'p1')).toBe(false);
  expect(logbook.record(p1).matches).toBe(1);
  const back = await world.bot('p1');
  await world.advance({ ticks: 2 });
  expect(recordOf(back)).toMatchObject({ matches: 1, wins: 1 });
}, 60_000);
