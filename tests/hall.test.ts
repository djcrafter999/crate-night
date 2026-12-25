import type { MapId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { BOOTH_X, PLINTHS } from '../map-scripts/hall.ts';
import { tagsAt } from '../modules/auction/tiles.ts';
import { game } from './support/game-copy.ts';
import { bots, startMatch } from './support/hall.ts';

scenario('the hall has its areas where content.md puts them', async (t) => {
  const world = await t.startGame(game);
  const hall = world.instance('crate-night:hall');
  if (hall === undefined) throw new Error('no hall');
  const tags = (x: number, y: number): readonly string[] => tagsAt(hall, x, y);
  const blocked = (x: number, y: number): boolean => !hall.isFree(x, y, 0);
  expect(hall.map.meta.width).toBe(44);
  expect(hall.map.meta.height).toBe(32);
  for (let x = 13; x <= 30; x++) expect(blocked(x, 8), `rail at ${x}`).toBe(true);
  for (const x of BOOTH_X) {
    expect(tags(x, 9)).toContain('pad');
    expect(tags(x, 10)).toContain('booth_back');
    expect(blocked(x - 1, 9) && blocked(x + 1, 9) && blocked(x, 11)).toBe(true);
    expect(blocked(x, 12)).toBe(false);
  }
  for (const [x, y] of PLINTHS) expect(blocked(x, y)).toBe(true);
  for (let y = 16; y <= 20; y++) {
    expect(tags(39, y)).toContain('pawn');
    expect(blocked(40, y)).toBe(true);
    expect(tags(4, y)).toContain('collector');
    expect(blocked(3, y)).toBe(true);
  }
  // No signing table in the hall since M3 (it is on the quay); the door is closed.
  for (let x = 18; x <= 25; x++) expect(tags(x, 27)).not.toContain('sign');
  expect([tags(21, 31), tags(22, 31)]).toEqual([['door_closed'], ['door_closed']]);
});

scenario('a bot on the hall floor cannot walk into a booth or across the rail', async (t) => {
  const world = await t.startGame(game);
  const players = await bots(world, 4);
  await startMatch(world, players);
  const alice = players[0]!;
  expect(alice.mapId()).toBe('crate-night:hall');
  for (const x of [BOOTH_X[0], BOOTH_X[3], BOOTH_X[7]]) {
    expect((await alice.moveTo(x, 9)).ok, `pad of booth at x ${x}`).toBe(false);
    expect((await alice.moveTo(x, 10)).ok, `back of booth at x ${x}`).toBe(false);
  }
  // The stage and the lot stand are behind the rail.
  expect((await alice.moveTo(21, 6)).ok).toBe(false);
  expect((await alice.moveTo(21, 5)).ok).toBe(false);
  // Standing right below the rail's ends does not help either.
  expect(await alice.moveTo(30, 9)).toEqual({ ok: true });
  await alice.step('north');
  await world.advance({ ms: 400 });
  expect(alice.self().y).toBe(9);
  expect((await alice.moveTo(29, 7)).ok).toBe(false);
});

/**
 * What a 1366 x 768 window shows around a player: the engine zooms to at least 12 rows of tiles, so 12 rows and 21.3
 * columns at 64 px a tile. A tile is wholly in view up to 5 rows and 10 columns away.
 */
const ROWS = 5;
const COLUMNS = 10;

scenario('In a 1366 x 768 window Vole, Harrow and the lot are in view from every booth, and the crates from where seats stand', async (t) => {
  const world = await t.startGame(game);
  const placed = world.server.world.project.maps.get('crate-night:hall' as MapId)!.entities;
  const at = (id: string) => placed.find((e) => e.id === id)!;
  for (const id of ['fig_vole', 'fig_harrow', 'lot_stand'])
    for (const x of BOOTH_X) {
      expect(Math.abs(at(id).x - x), `${id} from the booth at x ${x}`).toBeLessThanOrEqual(COLUMNS);
      expect(10 - at(id).y, `${id} from a booth's back tile`).toBeLessThanOrEqual(ROWS);
    }
  // The gathering spots (y 20 and 21) and the booth exits (y 14) see the plinths' row.
  for (const y of [14, 20, 21]) expect(Math.abs(at('plinth_1').y - y), `the plinths from row ${y}`).toBeLessThanOrEqual(ROWS);
});
