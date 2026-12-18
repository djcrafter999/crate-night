import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game, gameWith } from './support/game-copy.ts';
import { type Bot, bots, SIGN_PADS_B, sign, startMatch } from './support/hall.ts';

const copyOf = (world: { server: { world: { instanceOf(e: EntityId): { mapId: string; instanceKey: string } | undefined } } }, bot: Bot) => {
  const i = world.server.world.instanceOf(bot.self().id as EntityId);
  return i === undefined ? undefined : `${i.mapId}#${i.instanceKey}`;
};

scenario('R4: two tables start two matches in different hall copies', async (t) => {
  const world = await t.startGame(game, { seed: 1 });
  const auction = world.server.modules.use('auction');
  const a = await bots(world, 4, 'a');
  const b = await bots(world, 4, 'b');
  await startMatch(world, a);
  await startMatch(world, b, SIGN_PADS_B);
  const matches = auction.matches();
  expect(matches.map((m) => [m.key, m.table])).toEqual([
    ['match-1', 'A'],
    ['match-2', 'B'],
  ]);
  expect(new Set(a.map((x) => copyOf(world, x)))).toEqual(new Set(['crate-night:hall#match-1']));
  expect(new Set(b.map((x) => copyOf(world, x)))).toEqual(new Set(['crate-night:hall#match-2']));
  // Each copy has its own figures and crates; nobody sees the other table's seats.
  for (const x of a) expect(b.some((y) => x.find(y.self().name ?? "") !== undefined)).toBe(false);
  expect(a[0]!.find('Augustin Vole')).toBeDefined();
  expect(b[0]!.find('Augustin Vole')).toBeDefined();
  // Nobody else gets into a hall copy: a teleport there fails.
  const stray = await world.bot('stray');
  world.command('teleport stray 21 24 0 crate-night:hall');
  await world.advance({ ticks: 2 });
  expect(stray.mapId()).toBe('crate-night:quay');
}, 60_000);

scenario('R4: with every hall copy in use a full table waits, says so, and starts when a match ends', async (t) => {
  const world = await t.startGame(gameWith('{ maxHalls: 1, rounds: 1, lotsPerRound: 1, gatheringMs: 30000, previewMs: 1000, callMs: 500, revealMs: 500, sellBreakMs: 1000, lastPreviewMs: 1000, sealedBidMs: 1000, lastRevealMs: 1000, lastCallMs: 1000, closingMs: 1000 }'), { seed: 1 });
  const auction = world.server.modules.use('auction');
  const a = await bots(world, 4, 'a');
  const b = await bots(world, 4, 'b');
  await startMatch(world, a);
  for (const [i, x] of b.entries()) await sign(x, i, world, SIGN_PADS_B);
  // The countdown runs out, and table B still waits while match-1 runs.
  await world.advance({ seconds: 21 });
  expect(auction.matches().map((m) => m.key)).toEqual(['match-1']);
  expect(auction.table('B').full).toBe(true);
  const shown = b[0]!.events().filter((e) => e.name === 'auction:table' && (e.data as { table: string }).table === 'B').at(-1)?.data as { full: boolean };
  expect(shown.full).toBe(true);
  // When match-1 ends its seats come back to the quay and table B starts at once.
  for (let i = 0; i < 4000 && auction.match('match-1') !== null; i++) await world.advance({ ticks: 1 });
  await world.advance({ ticks: 3 });
  expect(auction.matches().map((m) => [m.key, m.table])).toEqual([['match-2', 'B']]);
  expect(auction.table('B').full).toBe(false);
  for (const x of a) expect(x.mapId()).toBe('crate-night:quay');
  for (const x of b) expect(copyOf(world, x)).toBe('crate-night:hall#match-2');
  // The ended match's copy is released once its players have gone.
  expect(world.server.world.instance('crate-night:hall' as never, 'match-1')).toBeUndefined();
}, 60_000);
