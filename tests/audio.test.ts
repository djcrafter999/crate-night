import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import type { EntityId } from '@flagstone-engine/schema';
import { game, gameWith } from './support/game-copy.ts';
import { type Bot, bots, startMatch, stepOff, stepOn, toCall, untilPhase } from './support/hall.ts';

const sounds = (bot: Bot, id: string) => bot.events().filter((e) => e.name === 'audio:play' && (e.data as { id: string }).id === `crate-night:${id}`);

test('every M2 and M4 sound in content.md has its JSON and its file', () => {
  const doc = readFileSync(`${game}/docs/content.md`, 'utf8');
  const ids = [...doc.matchAll(/`crate-night:(snd_\w+)`/g)].map((m) => m[1]!);
  const m2 = doc.split('\n').filter((l) => (l.includes('| M2 |') || l.includes('| M4 |')) && l.includes('snd_'));
  const due = [...new Set(m2.flatMap((l) => [...l.matchAll(/`crate-night:(snd_\w+)`/g)].map((m) => m[1]!)))];
  expect(due.length).toBe(13);
  expect(ids).toEqual(expect.arrayContaining(due));
  for (const id of due) {
    const def = JSON.parse(readFileSync(`${game}/content/sounds/${id}.json`, 'utf8')) as { file: string };
    expect(existsSync(`${game}/content/sounds/${def.file}`), def.file).toBe(true);
  }
});


test('M5: every sound, the music and the ambience exist, and CREDITS.md lists every file', () => {
  const credits = readFileSync(`${game}/CREDITS.md`, 'utf8');
  const defs = readdirSync(`${game}/content/sounds`).filter((f) => f.endsWith('.json'));
  expect(defs.map((f) => f.replace('.json', ''))).toEqual(expect.arrayContaining(['mus_hall', 'mus_quay', 'amb_harbour']));
  for (const f of defs) {
    const def = JSON.parse(readFileSync(`${game}/content/sounds/${f}`, 'utf8')) as { file: string; channel?: string };
    expect(existsSync(`${game}/content/sounds/${def.file}`), def.file).toBe(true);
    expect(credits, def.file).toContain(`sounds/${def.file}`);
    if (f.startsWith('mus_')) expect(def.channel, f).toBe('music');
    if (f.startsWith('amb_')) expect(def.channel, f).toBe('ambient');
  }
  // Every file in the folder belongs to a sound.
  const files = readdirSync(`${game}/content/sounds`).filter((f) => !f.endsWith('.json'));
  expect(files.sort()).toEqual(defs.map((f) => (JSON.parse(readFileSync(`${game}/content/sounds/${f}`, 'utf8')) as { file: string }).file).sort());
  // The hall and the quay loop their music.
  for (const [map, music] of [['hall', 'mus_hall'], ['quay', 'mus_quay']])
    expect(JSON.parse(readFileSync(`${game}/content/maps/${map}/map.json`, 'utf8')).properties?.music, map).toBe(`crate-night:${music}`);
});

scenario('a knock-down plays the gavel to the match\'s seats only; the Call rings the bell; steps tick and stepping off creaks', async (t) => {
  const world = await t.startGame(game, { seed: 3 });
  const players = await bots(world, 4);
  const [p1, p2, , p4] = players as [Bot, Bot, Bot, Bot];
  const onlooker = await world.bot('onlooker');
  await startMatch(world, players);
  await toCall(world, 1, 1);
  for (const b of players) expect(sounds(b, 'snd_call_bell').length).toBe(1);
  await stepOn(world, [p1, p2]);
  await untilPhase(world, 'clock', 1, 1);
  await world.advance({ seconds: 2 });
  expect(sounds(p4, 'snd_tick').length).toBeGreaterThanOrEqual(3);
  await stepOff(world, [p2]);
  await world.advance({ ticks: 2 });
  for (const b of players) expect(sounds(b, 'snd_step_out').length, b.self().name).toBe(1);
  await untilPhase(world, 'reveal', 1, 1);
  await world.advance({ ticks: 2 });
  for (const b of players) {
    expect(sounds(b, 'snd_gavel').length, b.self().name).toBe(1);
    expect(sounds(b, 'snd_crack').length, b.self().name).toBe(1);
  }
  // Someone in the hall who is not seated hears none of the match's sounds.
  for (const id of ['snd_call_bell', 'snd_tick', 'snd_step_out', 'snd_gavel', 'snd_crack']) expect(sounds(onlooker, id), id).toEqual([]);
}, 60_000);

scenario('the inspect rattle reaches only the inspector', async (t) => {
  const world = await t.startGame(game, { seed: 4 });
  const players = await bots(world, 4);
  await startMatch(world, players);
  await untilPhase(world, 'preview', 1);
  await world.advance({ ticks: 2 });
  const p1 = players[0]!;
  const crate = p1.entities().find((e) => (e.components['auction:crate'] as { lot: number } | undefined)?.lot === 2)!;
  expect((await p1.moveTo(18, 19)).ok).toBe(true);
  await p1.intent('auction:inspect', { entity: crate.id });
  await world.advance({ ms: 2100 });
  expect(sounds(p1, 'snd_inspect')).toHaveLength(1);
  for (const b of players.slice(1)) expect(sounds(b, 'snd_inspect')).toEqual([]);
}, 60_000);

scenario('M4: finding a crate note plays the paper to the finder only; opening a strongbox plays the lock to the opener only', async (t) => {
  const world = await t.startGame(
    gameWith('{ rounds: 1, lotsPerRound: 1, gatheringMs: 500, previewMs: 500, callMs: 500, revealMs: 500, lastPreviewMs: 500, sealedBidMs: 1000, lastRevealMs: 1000, lastCallMs: 5000 }'),
    { seed: 7 },
  );
  const inventory = world.server.modules.use('inventory');
  const players = await bots(world, 4);
  const [p1, p2] = players as [Bot, Bot];
  await startMatch(world, players);
  // p1 wins the Quiet Crate, which always holds a crate note.
  await untilPhase(world, 'sealed_bid');
  expect(await p1.intent('auction:bid', { amount: 25 })).toEqual({ ok: true });
  await untilPhase(world, 'last_reveal');
  await world.advance({ ticks: 2 });
  expect(sounds(p1, 'snd_note').length).toBe(1);
  for (const b of players.slice(1)) expect(sounds(b, 'snd_note'), b.self().name).toEqual([]);
  // p2 opens a strongbox at Last Call.
  await untilPhase(world, 'last_call');
  const id = p2.self().id as EntityId;
  inventory.give(id, 'crate-night:locked_strongbox', 1);
  await world.advance({ ticks: 1 });
  const slot = (p2.self().components['inventory:bag'] as { slots: ({ item: string } | null)[] }).slots.findIndex((x) => x?.item === 'crate-night:locked_strongbox');
  expect(await p2.intent('inventory:use', { bag: slot })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(sounds(p2, 'snd_strongbox').length).toBe(1);
  for (const b of [p1, ...players.slice(2)]) expect(sounds(b, 'snd_strongbox'), b.self().name).toEqual([]);
}, 60_000);

test('M5: no placeholder art or sound is left (#58)', () => {
  const credits = readFileSync(`${game}/CREDITS.md`, 'utf8');
  expect(credits).not.toMatch(/placeholder/i);
  for (const dir of ['sprites', 'tilesets', 'sounds']) {
    for (const f of readdirSync(`${game}/content/${dir}`)) {
      expect(f, `${dir}/${f}`).not.toMatch(/placeholder/i);
      // Every art and sound file is listed in CREDITS.md.
      if (!f.endsWith('.json')) expect(credits, `${dir}/${f}`).toContain(`${dir}/${f}`);
    }
  }
});
