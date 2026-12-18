import { readFileSync } from 'node:fs';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { FigureTag } from '../modules/auction/shared.ts';
import { EMPTY_RECORD, type LogbookRecord, Record } from '../modules/logbook/shared.ts';
import { game, gameWith } from './support/game-copy.ts';
import { type Bot, bots, startMatch, untilPhase } from './support/hall.ts';

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const LEDGER = 'crate-night:marigold_ledger';
const quiet = JSON.parse(readFileSync(`${game}/content/quiet_crate/quiet_crate.json`, 'utf8'));
/** A quick match whose Quiet Crate always holds the ledger (besides its note). */
const QUICK_LEDGER = gameWith(
  '{ rounds: 1, lotsPerRound: 1, gatheringMs: 500, previewMs: 500, callMs: 500, revealMs: 500, lastPreviewMs: 500, sealedBidMs: 1000, lastRevealMs: 1000, lastCallMs: 2000, closingMs: 1000 }',
  { 'content/quiet_crate/quiet_crate.json': { ...quiet, always: [...quiet.always, { item: LEDGER, count: 1 }] } },
);
const banter = JSON.parse(readFileSync(`${game}/content/banter/banter_ledger.json`, 'utf8')) as { lines: string[] };
const recordOf = (b: Bot) => b.self().components['logbook:record'] as LogbookRecord;
const ledgerLines = (b: Bot) => b.heard().filter((l) => l.channel === 'system' && (banter.lines.some((x) => l.text === `Vole: ${x}`) || l.text.startsWith('Harrow: I shall be'))).map((l) => l.text);

/** Two matches at once (tables A and B); p1 (table A) starts with this record and wins table A's Quiet Crate. */
async function winLedger(t: Parameters<Parameters<typeof scenario>[1]>[0], record: Partial<LogbookRecord>) {
  const world = await t.startGame(QUICK_LEDGER, { seed: 9 });
  const players = await bots(world, 4);
  const p1 = players[0]!;
  const id = p1.self().id as EntityId;
  world.server.world.instanceOf(id)!.entities.set(id, Record, { ...EMPTY_RECORD, ...record });
  await startMatch(world, players);
  const hall = world.server.world.instanceOf(id)!;
  // A second hall copy, as another table's match would have.
  const other = world.server.world.instances.create('crate-night:hall' as never, 'other-copy');
  await untilPhase(world, 'sealed_bid');
  expect(await p1.intent('auction:bid', { amount: 25 })).toEqual({ ok: true });
  await untilPhase(world, 'last_reveal');
  await world.advance({ ticks: 2 });
  const harrowIn = (i: typeof hall) => i.entities.with(FigureTag).some((e) => i.entities.get(e, FigureTag)?.figure === 'fig_harrow');
  return { world, p1, players, hall, other, harrowIn };
}

scenario('R41: an Archivist winning the ledger plays the three lines to the whole match, Harrow leaves that hall copy only, and the ledger is marked read', async (t) => {
  const { p1, players, hall, other, harrowIn } = await winLedger(t, { notes: ALL });
  const expected = [...banter.lines.map((l) => `Vole: ${l}`), 'Harrow: I shall be... elsewhere.'];
  for (const b of players) expect(ledgerLines(b), b.self().name).toEqual(expected);
  expect(p1.find('Inspector Corwin Harrow')).toBeUndefined();
  expect(harrowIn(hall)).toBe(false);
  expect(harrowIn(other)).toBe(true);
  expect(recordOf(p1).ledgerRead).toBe(true);
}, 60_000);

scenario('R41: a second ledger for the same character is ordinary cargo', async (t) => {
  const { p1, players, hall, harrowIn } = await winLedger(t, { notes: ALL, ledgerRead: true });
  expect(harrowIn(hall)).toBe(true);
  for (const b of players) expect(ledgerLines(b)).toEqual([]);
  expect(p1.find('Inspector Corwin Harrow')).toBeDefined();
  expect(recordOf(p1).ledgerRead).toBe(true);
}, 60_000);

scenario("R41: a non-Archivist's ledger is ordinary cargo", async (t) => {
  // Ten notes logged: the Quiet Crate's note makes eleven, still short of all 12.
  const { p1, players } = await winLedger(t, { notes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
  for (const b of players) expect(ledgerLines(b)).toEqual([]);
  expect(p1.find('Inspector Corwin Harrow')).toBeDefined();
  expect(recordOf(p1).ledgerRead).toBe(false);
  expect(recordOf(p1).notes).toHaveLength(11);
}, 60_000);
