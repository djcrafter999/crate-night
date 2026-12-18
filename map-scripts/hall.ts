import type { MapBuilder } from '@flagstone-engine/schema';

/**
 * Builds the Customs Hall (`crate-night:hall`, docs/content.md, Hall layout).
 *
 * The files in content/maps/hall/ are this script's output. To change the
 * map, edit this script, delete content/maps/hall/ and run:
 *   npx flagstone map script map-scripts/hall.ts
 */

/** Global tile IDs of the placeholder tileset. */
const FLOOR = 4;
const WALL = 5;

export default (b: MapBuilder): string => {
  const hall = b.newMap('hall', {
    width: 44,
    height: 32,
    tilesets: ['crate-night:placeholder'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  hall.fill(FLOOR).rect(0, 0, 44, 32, WALL, { outline: true });
  hall.place({ id: 'start', type: 'spawn_point', x: 21, y: 24 });
  return 'Built the Customs Hall shell.';
};
