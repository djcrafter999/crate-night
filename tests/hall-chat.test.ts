import { readFileSync } from 'node:fs';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game, gameCopy } from './support/game-copy.ts';
import { bots, startMatch, untilPhase } from './support/hall.ts';

/** The game with a second map, `crate-night:yard` (a copy of the hall's floor without its figures), to stand outside the hall. */
const withYard = () =>
  gameCopy({
    'content/maps/yard/map.json': readFileSync(`${game}/content/maps/hall/map.json`, 'utf8'),
    'content/maps/yard/entities.json': [{ id: 'start', type: 'spawn_point', x: 21, y: 24 }],
    'content/maps/yard/chunks/0/0_0.json': readFileSync(`${game}/content/maps/hall/chunks/0/0_0.json`, 'utf8'),
    'content/maps/yard/chunks/0/1_0.json': readFileSync(`${game}/content/maps/hall/chunks/0/1_0.json`, 'utf8'),
  });

scenario('R33: a line on the hall channel reaches everyone in the hall and nobody outside it; global and whisper still work', async (t) => {
  const world = await t.startGame(withYard(), { seed: 2 });
  const players = await bots(world, 4);
  const [p1, p2, p3, p4] = players;
  const outside = await world.bot('outside');
  expect(world.command('teleport outside 21 24 0 crate-night:yard').ok).toBe(true);
  await world.advance({ ticks: 3 });
  expect(outside.mapId()).toBe('crate-night:yard');
  await startMatch(world, players);
  await untilPhase(world, 'preview', 1);

  // p1 and p4 stand far apart (more than the local range of 12), and the hall channel still carries.
  world.command('teleport p1 6 14');
  world.command('teleport p4 37 29');
  await world.advance({ ticks: 2 });
  await p1!.say('I can smell the saffron from here', 'auction:hall');
  await world.advance({ ticks: 2 });
  for (const b of players) expect(b.heard().some((l) => l.channel === 'auction:hall' && l.from === 'p1' && l.text === 'I can smell the saffron from here')).toBe(true);
  expect(outside.heard().some((l) => l.text.includes('saffron'))).toBe(false);

  // From outside the hall the channel is refused.
  expect(world.server.modules.use('chat').say(world.instance('crate-night:yard')!, outside.self().id as never, 'auction:hall', 'hello?')).toEqual({ ok: false, code: 'not_in_hall' });

  // The auctioneer's lines go to the match's seats only (system lines), never to the yard.
  expect(p2!.heard().some((l) => l.channel === 'system' && l.text.startsWith('Vole:'))).toBe(true);
  expect(outside.heard().some((l) => l.text.startsWith('Vole:'))).toBe(false);

  // Global and whisper work as usual, across maps.
  await p3!.say('anyone out there?', 'global');
  await outside.say('psst, p2', 'whisper', 'p2');
  await world.advance({ ticks: 2 });
  expect(outside.heard().some((l) => l.channel === 'global' && l.text === 'anyone out there?')).toBe(true);
  expect(p2!.heard().some((l) => l.channel === 'whisper' && l.text === 'psst, p2')).toBe(true);
  expect(p1!.heard().some((l) => l.text === 'psst, p2')).toBe(false);
}, 60_000);
