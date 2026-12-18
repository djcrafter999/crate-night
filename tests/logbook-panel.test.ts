import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { type LogbookRecord, type LogbookView, Record } from '../modules/logbook/shared.ts';
import { gameWith } from './support/game-copy.ts';
import { type Bot, bots, startMatch, untilPhase } from './support/hall.ts';

const QUICK = gameWith(
  '{ rounds: 1, lotsPerRound: 1, gatheringMs: 500, previewMs: 500, callMs: 500, revealMs: 500, lastPreviewMs: 500, sealedBidMs: 500, lastRevealMs: 500, lastCallMs: 2000, closingMs: 1000, abandonMs: 2000 }',
);
const recordOf = (b: Bot) => b.self().components['logbook:record'] as LogbookRecord;
const shown = (b: Bot): LogbookView[] => b.events().filter((e) => e.name === 'logbook:show').map((e) => e.data as LogbookView);

scenario('R38: /logbook-open shows the record of the match just played, to its owner only', async (t) => {
  const world = await t.startGame(QUICK, { seed: 5 });
  const players = await bots(world, 4);
  const [p1, p2] = players as [Bot, Bot];
  await startMatch(world, players);
  await untilPhase(world, 'closing');
  await world.advance({ ticks: 3 });
  expect(recordOf(p1).matches).toBe(1);

  expect(await p1.command('logbook-open')).toMatchObject({ ok: true });
  await world.advance({ ticks: 2 });
  const [view] = shown(p1);
  expect(view).toBeDefined();
  expect(view!.name).toBe('p1');
  expect(view!.record).toEqual(recordOf(p1));
  expect(view!.notes).toEqual([]);
  expect(shown(p2)).toEqual([]);
}, 60_000);

scenario('R38: the notice board asks for the same panel, with sets by name and the notes found to re-read', async (t) => {
  const world = await t.startGame(QUICK, { seed: 6 });
  const [p1] = (await bots(world, 1)) as [Bot];
  const id = p1.self().id as EntityId;
  const record: LogbookRecord = {
    matches: 3,
    wins: 1,
    bestNight: 412,
    bestLot: 95,
    sets: { 'crate-night:set_cabin': 1, 'crate-night:set_spice': 2 },
    notes: [2, 1],
    ledgerRead: false,
    title: null,
  };
  world.server.world.instanceOf(id)!.entities.set(id, Record, record);
  expect(await p1.intent('logbook:open', {})).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  const view = shown(p1).at(-1)!;
  expect(view.record).toEqual(record);
  expect(view.sets).toEqual([
    { name: "Captain's Cabin", times: 1 },
    { name: expect.any(String), times: 2 },
  ]);
  expect(view.sets[1]!.name).not.toContain('crate-night:');
  expect(view.notes.map((n) => n.number)).toEqual([2, 1]);
  expect(view.notes[1]!.text).toMatch(/^If you are reading this, the Marigold did not come home/);
}, 60_000);
