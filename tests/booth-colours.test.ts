import { readFileSync } from 'node:fs';
import type { EntityId } from '@flagstone-engine/schema';
import { Sprite } from '@flagstone-engine/sim';
import { scenario, type TestWorld } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { game, gameWith, SHORT_MATCH } from './support/game-copy.ts';
import { type Bot, bots, startMatch, untilPhase } from './support/hall.ts';

const PLAIN = 'crate-night:character';
const boothSprite = (n: number) => `crate-night:character_booth_${n}`;
const spriteOn = (world: TestWorld, id: number): string | undefined =>
  world.server.world.instanceOf(id as EntityId)?.entities.get(id as EntityId, Sprite)?.spriteId;
/** The sprite one player's browser is told another player has. */
const seenBy = (viewer: Bot, name: string): string | undefined => {
  const id = viewer.find(name)?.id;
  return id === undefined ? undefined : (viewer.mirror.entities.get(id)?.[Sprite.id] as { spriteId: string } | undefined)?.spriteId;
};

scenario('#125: all 8 seats show their own booth colour to the other seats, and the plain character on the quay', async (t) => {
  const world = await t.startGame(gameWith(SHORT_MATCH), { seed: 1 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 8);
  const stray = await world.bot('stray');
  for (const p of players) expect(seenBy(stray, p.self().name!)).toBe(PLAIN);
  await startMatch(world, players);
  const seats = auction.match()!.seatViews;
  expect(seats.map((s) => s.booth)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  for (const viewer of players) for (const s of seats) expect(seenBy(viewer, s.name), s.name).toBe(boothSprite(s.booth));
  // Moves into and out of the booths keep the colour, through Closing.
  for (const phase of ['call', 'last_preview', 'closing']) {
    await untilPhase(world, phase);
    await world.advance({ ticks: 2 });
    for (const s of seats) expect(seenBy(players[0]!, s.name), `${s.name} in ${phase}`).toBe(boothSprite(s.booth));
  }
  for (let i = 0; i < 1000 && auction.match() !== null; i++) await world.advance({ ticks: 1 });
  await world.advance({ ticks: 3 });
  for (const p of players) {
    expect(p.mapId()).toBe('crate-night:quay');
    expect(seenBy(stray, p.self().name!)).toBe(PLAIN);
  }
}, 60_000);

scenario('#125: a player who leaves the match is plain on the quay; regulars keep their own figures', async (t) => {
  const world = await t.startGame(gameWith('{ regularsAfterMs: 1000, countdownMs: 1000 }'), { seed: 3 });
  const [p1, p2] = await bots(world, 2);
  await startMatch(world, [p1!, p2!]);
  expect(seenBy(p1!, 'p2')).toBe(boothSprite(2));
  expect(seenBy(p1!, 'Old Pell')).toBe('crate-night:spr_figures');
  await p2!.command('auction-leave');
  await world.advance({ ticks: 3 });
  expect(p2!.mapId()).toBe('crate-night:quay');
  expect(spriteOn(world, p2!.self().id)).toBe(PLAIN);
}, 60_000);

scenario('#125: logging back in keeps the booth colour during the match, and is plain after a restart ended it', async (t) => {
  const world = await t.startGame(game, { seed: 2 });
  const players = await bots(world, 4);
  await startMatch(world, players);
  players[2]!.close();
  // Longer than the engine keeps a disconnected character (10 s): the player comes back as a new entity.
  await world.advance({ seconds: 12 });
  const back = await world.bot('p3');
  await world.advance({ ticks: 3 });
  expect(seenBy(players[0]!, 'p3')).toBe(boothSprite(3));
  expect(seenBy(back, 'p1')).toBe(boothSprite(1));
  // The server stops mid-match: the characters were saved in their booth colours, and their match is gone.
  world.restart();
  const again = await world.bot('p3');
  await world.advance({ ticks: 3 });
  expect(again.mapId()).toBe('crate-night:quay');
  expect(spriteOn(world, again.self().id)).toBe(PLAIN);
}, 60_000);

test('#125: the booth sheets have the plain character\'s frames and animations, each with its own picture', () => {
  const read = (name: string) => {
    const { image, ...rest } = JSON.parse(readFileSync(`${game}/content/sprites/${name}.sprite.json`, 'utf8')) as { image: string };
    return { rest, png: readFileSync(`${game}/content/sprites/${image}`).toString('base64') };
  };
  const all = [read('character'), ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => read(`character_booth_${n}`))];
  for (const s of all) expect(s.rest).toEqual(all[0]!.rest);
  expect(new Set(all.map((s) => s.png)).size).toBe(9);
});
