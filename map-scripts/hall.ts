import type { MapBuilder } from '@flagstone-engine/schema';

/**
 * Builds the Customs Hall (`crate-night:hall`) from docs/content.md, Hall
 * layout. x runs east from the west wall, y south from the north wall.
 *
 * The files in content/maps/hall/ are this script's output. To change the
 * map, edit this script, delete content/maps/hall/ and run:
 *   npx flagstone map script map-scripts/hall.ts
 */

/** Global tile IDs of `crate-night:ts_hall` (index + 1; art-scripts/hall.mjs). */
const FLOOR = 1;
const WALL = 2;
const STAGE = 3;
const RAIL = 4;
const PAD = 5;
const BACK = 6;
const PLINTH = 7;
const COUNTER = 8;
const TABLE = 9;
const PAWN = 10;
const COLLECTOR = 11;
const DOOR = 13;
/** The door when open (set by the auction module in a hall copy at Closing). */
export const DOOR_OPEN = 14;

/** Booth n (1 to 8, west to east) has its pad at (x, 9), its back at (x, 10) and its exit at (x, 14). */
export const BOOTH_X = [14, 16, 18, 20, 22, 24, 26, 28] as const;
/** Plinths of lots 1 to 4 on the dock floor. */
export const PLINTHS = [
  [12, 18],
  [18, 18],
  [25, 18],
  [31, 18],
] as const;

export default (b: MapBuilder): string => {
  const hall = b.newMap('hall', {
    width: 44,
    height: 32,
    tilesets: ['crate-night:ts_hall'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  hall.fill(FLOOR).rect(0, 0, 44, 32, WALL, { outline: true });

  // Stage (x 14-29, y 2-6), closed off by walls at x 13 and 30 and the rail in front.
  hall.rect(14, 1, 16, 7, STAGE);
  hall.rect(13, 1, 1, 7, WALL).rect(30, 1, 1, 7, WALL);
  // The lot stand and the figures are near the rail: the engine always shows 12 rows of tiles at least, and with only
  // 12 (a 768 px high window) the back of the stage is out of view, or behind the clock board, from the booths (#151).
  // Such a window is about 21 tiles wide, so only x 18 to 24 is in view from both booth 1 and booth 8. Vole and the lot
  // stand by the rail, below the standings from booth 8; three tiles and one row keep the names apart.
  hall.place({ id: 'lot_stand', type: 'stage_crate', x: 21, y: 7 });
  hall.place({
    id: 'fig_vole',
    type: 'figure',
    x: 18,
    y: 7,
    props: { name: 'Augustin Vole', sprite: 'crate-night:spr_figures', animation: 'vole', lines: 'crate-night:lines_vole_tips' },
  });

  hall.place({
    id: 'fig_harrow',
    type: 'figure',
    x: 23,
    y: 6,
    props: { name: 'Inspector Corwin Harrow', sprite: 'crate-night:spr_figures', animation: 'harrow', lines: 'crate-night:lines_harrow' },
  });

  // The rail (y 8) and the eight booths behind it (y 9-10), back wall on y 11.
  hall.rect(13, 8, 18, 1, RAIL);
  hall.rect(13, 9, 17, 2, WALL).rect(13, 11, 17, 1, WALL);
  for (const x of BOOTH_X) hall.set(x, 9, PAD).set(x, 10, BACK);

  // Dock floor with the four plinths.
  PLINTHS.forEach(([x, y], i) => {
    hall.set(x, y, PLINTH);
    hall.place({ id: `plinth_${i + 1}`, type: 'plinth_crate', x, y, props: { lot: i + 1 } });
  });

  // The Last Lot stand, a fifth plinth in the middle of the dock (M2).
  hall.set(21, 18, PLINTH);
  hall.place({ id: 'last_lot_stand', type: 'last_lot_stand', x: 21, y: 18 });
  // Steady dust over the dock floor (content.md, Particles).
  for (const x of [12, 21, 30]) hall.place({ id: `dust_${x}`, type: 'emitter', x, y: 23, props: { particles: 'crate-night:p_dust' } });

  // Pawn counter (x 40, y 16-20) with Penhallow's nook behind it, pawn tiles in front (x 39).
  hall.rect(40, 15, 3, 1, WALL).rect(40, 21, 3, 1, WALL);
  hall.rect(40, 16, 1, 5, COUNTER).rect(39, 16, 1, 5, PAWN);
  hall.place({
    id: 'fig_penhallow',
    type: 'figure',
    x: 41,
    y: 18,
    props: { name: 'Gus Penhallow', sprite: 'crate-night:spr_figures', animation: 'penhallow', lines: 'crate-night:lines_penhallow' },
  });
  // Collector's table (x 3, y 16-20) with Oyelaran's nook, collector tiles in front (x 4).
  hall.rect(1, 15, 3, 1, WALL).rect(1, 21, 3, 1, WALL);
  hall.rect(3, 16, 1, 5, TABLE).rect(4, 16, 1, 5, COLLECTOR);
  hall.place({
    id: 'fig_oyelaran',
    type: 'figure',
    x: 2,
    y: 18,
    props: { name: 'Madame Ines Oyelaran', sprite: 'crate-night:spr_figures', animation: 'oyelaran', lines: 'crate-night:lines_oyelaran' },
  });

  // The door to the quay: closed (it blocks) until the auction module opens it at Closing (R6).
  hall.set(21, 31, DOOR).set(22, 31, DOOR);

  hall.place({ id: 'start', type: 'spawn_point', x: 21, y: 24 });
  // The hall's music loops while players are in it (audio module; M5).
  // Every match plays in its own copy of the hall (R4).
  hall.props({ properties: { music: 'crate-night:mus_hall' }, instancePolicy: 'perMatch' });
  return 'Built the Customs Hall: stage, rail, 8 booths, dock floor with 4 plinths, pawn counter, collector, the door.';
};
