import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { PlayerControlled } from '@flagstone-engine/sim';
import { expect, test } from 'vitest';
import { EMPTY_RECORD, earnedTitles, type LogbookRecord, Record } from '../modules/logbook/shared.ts';
import { gameWith } from './support/game-copy.ts';
import { type Bot, bots, startMatch, untilPhase } from './support/hall.ts';

const QUICK = gameWith(
  '{ rounds: 1, lotsPerRound: 1, gatheringMs: 500, previewMs: 500, callMs: 500, revealMs: 500, lastPreviewMs: 500, sealedBidMs: 500, lastRevealMs: 500, lastCallMs: 2000, closingMs: 1000, abandonMs: 2000 }',
);
const SETS = ['crate-night:set_cabin', 'crate-night:set_curios', 'crate-night:set_dinner', 'crate-night:set_spice'];
const recordOf = (b: Bot) => b.self().components['logbook:record'] as LogbookRecord;
const setRecord = (world: { server: { world: { instanceOf(e: EntityId): unknown } } }, b: Bot, r: LogbookRecord) => {
  const id = b.self().id as EntityId;
  (world.server.world.instanceOf(id) as { entities: { set(e: EntityId, c: typeof Record, v: LogbookRecord): void } }).entities.set(id, Record, r);
};
const titleLines = (b: Bot) => b.heard().filter((l) => l.channel === 'system' && l.text.startsWith('Title earned:')).map((l) => l.text);

test('R39: each title and the record that earns it', () => {
  expect(earnedTitles(EMPTY_RECORD, SETS)).toEqual([]);
  expect(earnedTitles({ ...EMPTY_RECORD, matches: 5 }, SETS)).toEqual(['Regular']);
  expect(earnedTitles({ ...EMPTY_RECORD, bestLot: 199 }, SETS)).toEqual([]);
  expect(earnedTitles({ ...EMPTY_RECORD, bestLot: 200 }, SETS)).toEqual(['Sharp Eye']);
  expect(earnedTitles({ ...EMPTY_RECORD, sets: { [SETS[0]!]: 3, [SETS[1]!]: 1, [SETS[2]!]: 1 } }, SETS)).toEqual([]);
  expect(earnedTitles({ ...EMPTY_RECORD, sets: Object.fromEntries(SETS.map((s) => [s, 1])) }, SETS)).toEqual(['Collector']);
  expect(earnedTitles({ ...EMPTY_RECORD, notes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }, SETS)).toEqual([]);
  expect(earnedTitles({ ...EMPTY_RECORD, notes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }, SETS)).toEqual(['Archivist']);
  expect(earnedTitles({ ...EMPTY_RECORD, wins: 10 }, SETS)).toEqual(["Auctioneer's Favourite"]);
});

scenario('R39: the fifth match earns Regular at Closing; an unearned title is refused, an earned one is chosen', async (t) => {
  const world = await t.startGame(QUICK, { seed: 11 });
  const players = await bots(world, 4);
  const [p1] = players as [Bot];
  setRecord(world, p1, { ...EMPTY_RECORD, matches: 4 });
  expect(await p1.command('logbook-title Regular')).toMatchObject({ ok: false, output: 'You have not earned Regular yet.' });
  await startMatch(world, players);
  await untilPhase(world, 'closing');
  await world.advance({ ticks: 3 });
  expect(recordOf(p1).matches).toBe(5);
  expect(titleLines(p1)).toEqual(['Title earned: Regular. Choose it with /logbook-title Regular.']);
  expect(titleLines(players[1]!)).toEqual([]);
  expect(await p1.command('logbook-title Sharp Eye')).toMatchObject({ ok: false });
  expect(await p1.command('logbook-title Duke')).toMatchObject({ ok: false });
  expect(await p1.command('logbook-title regular')).toMatchObject({ ok: true });
  await world.advance({ ticks: 2 });
  expect(recordOf(p1).title).toBe('Regular');
  expect(await p1.command('logbook-title')).toMatchObject({ ok: true });
  await world.advance({ ticks: 2 });
  expect(recordOf(p1).title).toBeNull();
}, 60_000);

scenario('R39: a +210 lot at Closing earns Sharp Eye', async (t) => {
  const world = await t.startGame(QUICK, { seed: 12 });
  const [p1] = (await bots(world, 1)) as [Bot];
  const logbook = world.server.modules.use('logbook');
  const character = world.server.world.instanceOf(p1.self().id as EntityId)!.entities.get(p1.self().id as EntityId, PlayerControlled)!.characterId;
  logbook.addMatch(character, { won: true, coin: 510, bestLot: 210, sets: [] });
  await world.advance({ ticks: 2 });
  expect(logbook.titles(character)).toEqual(['Sharp Eye']);
  expect(titleLines(p1)).toEqual(['Title earned: Sharp Eye. Choose it with /logbook-title Sharp Eye.']);
}, 60_000);

scenario("R39: the chosen title shows in the other seats' standings", async (t) => {
  const world = await t.startGame(QUICK, { seed: 13 });
  const players = await bots(world, 4);
  const [p1, p2] = players as [Bot, Bot];
  setRecord(world, p1, { ...EMPTY_RECORD, wins: 10, title: "Auctioneer's Favourite" });
  await startMatch(world, players);
  await untilPhase(world, 'reveal', 1, 1);
  await world.advance({ ticks: 2 });
  const seats = p2.events().filter((e) => e.name === 'auction:standings').at(-1)!.data as { seats: { name: string; title?: string }[] };
  expect(seats.seats.find((s) => s.name === 'p1')!.title).toBe("Auctioneer's Favourite");
  expect(seats.seats.find((s) => s.name === 'p2')!.title).toBeUndefined();
}, 60_000);
