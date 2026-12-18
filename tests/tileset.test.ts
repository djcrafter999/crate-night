import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { game } from './support/game-copy.ts';

interface Tile {
  blocksMove?: boolean;
  blocksSight?: boolean;
  tags?: string[];
}
const tileset = JSON.parse(readFileSync(`${game}/content/tilesets/ts_hall.tileset.json`, 'utf8')) as {
  tiles: Record<string, Tile>;
};
const tile = (i: number): Tile => tileset.tiles[String(i)] ?? {};

test('the hall tileset blocks and tags the tiles of content.md', () => {
  // Rail: blocks walking, not sight.
  expect(tile(3)).toEqual({ blocksMove: true });
  // Wall, plinth, counter and table block both.
  for (const i of [1, 6, 7, 8]) expect(tile(i)).toEqual({ blocksMove: true, blocksSight: true });
  const tagged = Object.fromEntries(Object.entries(tileset.tiles).flatMap(([i, t]) => (t.tags ?? []).map((tag) => [tag, Number(i)])));
  expect(tagged).toEqual({ pad: 4, booth_back: 5, pawn: 9, collector: 10, sign: 11, door_closed: 12, door: 13 });
  // The closed door blocks; the open door (Closing) does not.
  expect(tile(12)).toEqual({ blocksMove: true, blocksSight: true, tags: ['door_closed'] });
  expect(tile(13)).toEqual({ tags: ['door'] });
});
