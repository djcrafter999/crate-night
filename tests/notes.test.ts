import { readdirSync, readFileSync } from 'node:fs';
import type { EntityId } from '@flagstone-engine/schema';
import { clientContent } from '@flagstone-engine/server';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { EMPTY_RECORD, type LogbookRecord, type Note, Record } from '../modules/logbook/shared.ts';
import { game, gameWith } from './support/game-copy.ts';
import { type Bot, bots, startMatch, untilPhase } from './support/hall.ts';

const NOTE = 'crate-night:crate_note';
const notes = readdirSync(`${game}/content/note`).map((f) => JSON.parse(readFileSync(`${game}/content/note/${f}`, 'utf8')) as Note);
const QUICK = gameWith(
  '{ rounds: 1, lotsPerRound: 1, gatheringMs: 500, previewMs: 500, callMs: 500, revealMs: 500, lastPreviewMs: 500, sealedBidMs: 1000, lastRevealMs: 1000, lastCallMs: 2000, closingMs: 1000 }',
);
const recordOf = (b: Bot) => b.self().components['logbook:record'] as LogbookRecord | undefined;

test('R37: notes 1 to 12, in three acts, each written (60 to 120 words)', () => {
  expect(notes.map((n) => n.number).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (const n of notes) expect(n.act, `note ${n.number}`).toBe(n.number <= 4 ? 1 : n.number <= 8 ? 2 : 3);
  for (const n of notes) {
    const words = n.text.split(/\s+/).length;
    expect(words, `note ${n.number}`).toBeGreaterThanOrEqual(60);
    expect(words, `note ${n.number}`).toBeLessThanOrEqual(120);
  }
  expect(notes.find((n) => n.number === 1)!.text).toMatch(/^If you are reading this, the Marigold did not come home/);
});

/** Starts a quick match in which p1 has these notes logged and wins the Quiet Crate (which always holds a note). */
async function winQuietCrate(t: Parameters<Parameters<typeof scenario>[1]>[0], logged: number[]) {
  const world = await t.startGame(QUICK, { seed: 7 });
  const players = await bots(world, 4);
  const p1 = players[0]!;
  await startMatch(world, players);
  const id = p1.self().id as EntityId;
  world.server.world.instanceOf(id)!.entities.set(id, Record, { ...EMPTY_RECORD, notes: logged });
  await untilPhase(world, 'sealed_bid');
  expect(await p1.intent('auction:bid', { amount: 25 })).toEqual({ ok: true });
  await untilPhase(world, 'last_reveal');
  await world.advance({ ticks: 2 });
  return { world, p1, id, players };
}

scenario('R37: with notes 1 and 3 logged, a won note is note 2: logged at once, its text in the reader; the pawnbroker refuses it; it is gone after Closing', async (t) => {
  const { world, p1, id, players } = await winQuietCrate(t, [1, 3]);
  const inventory = world.server.modules.use('inventory');
  const found = p1.events().filter((e) => e.name === 'logbook:note').map((e) => e.data as { number: number; text: string });
  expect(found).toHaveLength(1);
  expect(found[0]).toEqual({ number: 2, act: 1, text: notes.find((n) => n.number === 2)!.text });
  expect(recordOf(p1)!.notes).toEqual([1, 3, 2]);
  expect(inventory.count(id, NOTE)).toBe(1);
  // Nobody else gets the note's text.
  for (const b of players.slice(1)) expect(b.events().filter((e) => e.name === 'logbook:note')).toEqual([]);
  expect(world.server.modules.use('shops').offer('crate-night:pawnbroker', NOTE)).toBeUndefined();
  await untilPhase(world, 'closing');
  await world.advance({ ticks: 2 });
  expect(inventory.count(id, NOTE)).toBe(0);
  expect(recordOf(p1)!.notes).toEqual([1, 3, 2]);
}, 60_000);

scenario('R37: a character with all 12 notes gets a blank page', async (t) => {
  const { p1 } = await winQuietCrate(t, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const found = p1.events().filter((e) => e.name === 'logbook:note').map((e) => e.data as { number: number | null; text: string });
  expect(found).toHaveLength(1);
  expect(found[0]!.number).toBeNull();
  expect(found[0]!.text).toMatch(/blank page/i);
  expect(recordOf(p1)!.notes).toHaveLength(12);
}, 60_000);

scenario('R37: over 13 matches one character finds notes 1 to 12 in order, then a blank page', async (t) => {
  const world = await t.startGame(QUICK, { seed: 7 });
  const auction = world.server.modules.use('auction');
  // A long history: p1's events must reach back over all 13 matches.
  const players = await Promise.all(['p1', 'p2', 'p3', 'p4'].map((n) => world.bot(n, { history: 1_000_000 })));
  const p1 = players[0]!;
  const found = () => p1.events().filter((e) => e.name === 'logbook:note').map((e) => e.data as { number: number | null; text: string });
  for (let night = 1; night <= 13; night++) {
    await startMatch(world, players);
    await untilPhase(world, 'sealed_bid');
    expect(await p1.intent('auction:bid', { amount: 25 })).toEqual({ ok: true });
    await untilPhase(world, 'last_reveal');
    await world.advance({ ticks: 2 });
    expect(found(), `match ${night}`).toHaveLength(night);
    // Everyone goes back to the quay and signs again.
    for (let i = 0; i < 400 && auction.match() !== null; i++) await world.advance({ ticks: 1 });
    await world.advance({ ticks: 2 });
  }
  const twelve = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  expect(found().map((f) => f.number)).toEqual([...twelve, null]);
  for (const n of twelve) expect(found()[n - 1]!.text).toBe(notes.find((x) => x.number === n)!.text);
  expect(found()[12]!.text).toMatch(/blank page/i);
  expect(recordOf(p1)!.notes).toEqual(twelve);
}, 120_000);

scenario('R37: note texts never reach the browser in the content download', async (t) => {
  const world = await t.startGame(game);
  const { modules, project } = world.server;
  expect(modules.serverOnlyContent).toContain('note');
  const sent = JSON.stringify(clientContent(project, 0, modules.contentTypes, modules.serverOnlyContent));
  expect(sent).toContain('crate_note'); // the item is public
  for (const n of notes) expect(sent).not.toContain(n.text.slice(0, 40));
  expect(sent).not.toContain('note_01');
});
