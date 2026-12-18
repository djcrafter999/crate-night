import { scenario } from '@flagstone-engine/testkit';
import type { EntityId } from '@flagstone-engine/schema';
import { expect } from 'vitest';
import { PAD_Y, TABLE_A_X, TABLE_B_X } from '../map-scripts/quay.ts';
import { tagsAt } from '../modules/auction/tiles.ts';
import { game } from './support/game-copy.ts';

scenario('the quay has its areas where content.md puts them', async (t) => {
  const world = await t.startGame(game);
  const quay = world.instance('crate-night:quay');
  if (quay === undefined) throw new Error('no quay');
  const tags = (x: number, y: number): readonly string[] => tagsAt(quay, x, y);
  const blocked = (x: number, y: number): boolean => !quay.isFree(x, y, 0);
  expect(quay.map.meta.width).toBe(40);
  expect(quay.map.meta.height).toBe(24);
  // The Customs House front closes the north side.
  for (let x = 0; x < 40; x++) for (let y = 0; y <= 2; y++) expect(blocked(x, y), `front at ${x},${y}`).toBe(true);
  // Two tables of eight signing pads, each pad walkable, the table behind it not.
  for (let i = 0; i < 8; i++) {
    expect(tags(TABLE_A_X + i, PAD_Y)).toEqual(['sign', 'table_a']);
    expect(tags(TABLE_B_X + i, PAD_Y)).toEqual(['sign', 'table_b']);
    expect(blocked(TABLE_A_X + i, PAD_Y)).toBe(false);
    expect(blocked(TABLE_A_X + i, PAD_Y - 1)).toBe(true);
    expect(blocked(TABLE_B_X + i, PAD_Y - 1)).toBe(true);
  }
  // The notice board blocks walking; the spawn is free; the water is not walkable.
  expect(blocked(20, 4)).toBe(true);
  expect(blocked(20, 12)).toBe(false);
  for (let x = 0; x < 40; x++) for (let y = 20; y <= 23; y++) expect(blocked(x, y), `water at ${x},${y}`).toBe(true);
});

scenario('a bot on the quay walks from the spawn to both tables but not into the water', async (t) => {
  const world = await t.startGame(game);
  const ann = await world.bot('ann');
  world.command('teleport ann 20 12 0 crate-night:quay');
  await world.advance({ ticks: 2 });
  if (world.server.world.instanceOf(ann.self().id as EntityId)?.mapId !== 'crate-night:quay') return expect.fail('ann is not on the quay');
  expect(await ann.moveTo(TABLE_A_X, PAD_Y)).toEqual({ ok: true });
  expect(await ann.moveTo(TABLE_B_X + 7, PAD_Y)).toEqual({ ok: true });
  expect((await ann.moveTo(20, 21)).ok).toBe(false);
});
