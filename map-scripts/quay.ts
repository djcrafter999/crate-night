import type { MapBuilder } from '@flagstone-engine/schema';

/**
 * Builds Gullet Quay (`crate-night:quay`) from docs/content.md, Quay layout.
 * x runs east, y south, both from 0.
 *
 * The files in content/maps/quay/ are this script's output. To change the
 * map, edit this script, delete content/maps/quay/ and run:
 *   npx flagstone map script map-scripts/quay.ts
 */

/** Global tile IDs of `crate-night:ts_quay` (index + 1; art-scripts/quay.mjs). */
const COBBLE = 1;
const BRICK = 2;
const DOORS = 3;
const LAMP = 4;
const PAD_A = 5;
const PAD_B = 6;
const TABLE = 7;
const BOARD = 8;
const BOLLARD = 9;
const CRATES = 10;
const ROPE = 11;
const BENCH = 12;
const WATER = 13;
const EDGE = 14;

/** The signing pads: table A at x 8-15, table B at x 24-31, both on y 8. */
export const TABLE_A_X = 8;
export const TABLE_B_X = 24;
export const PAD_Y = 8;
/** The notice board: clicking it opens the rules card. */
export const NOTICE_BOARD = { x: 20, y: 4 } as const;

/** The lamp posts in front of the Customs House, on y 3. */
const LAMP_XS = [2, 8, 14, 26, 32, 38];

export default (b: MapBuilder): string => {
  const quay = b.newMap('quay', {
    width: 40,
    height: 24,
    tilesets: ['crate-night:ts_quay'],
    layers: [{ id: 'ground', pass: 'ground' }],
  });
  quay.fill(COBBLE);

  // The Customs House front (y 0-2) with its doors at (19-20, 1) and a lamp every 6 tiles in front.
  quay.rect(0, 0, 40, 3, BRICK);
  quay.set(19, 1, DOORS).set(20, 1, DOORS).set(19, 2, DOORS).set(20, 2, DOORS);
  for (const x of LAMP_XS) quay.set(x, 3, LAMP);

  // The notice board (click: the rules card), with Minnow beside it.
  quay.set(NOTICE_BOARD.x, NOTICE_BOARD.y, BOARD);
  quay.place({
    id: 'fig_minnow',
    type: 'figure',
    x: 18,
    y: 5,
    props: { name: 'Minnow', sprite: 'crate-night:spr_figures', animation: 'minnow', lines: 'crate-night:lines_minnow' },
  });

  // Two signing tables of eight pads, the table itself behind them.
  for (const [x0, pad] of [
    [TABLE_A_X, PAD_A],
    [TABLE_B_X, PAD_B],
  ] as const) {
    quay.rect(x0, PAD_Y - 1, 8, 1, TABLE);
    quay.rect(x0, PAD_Y, 8, 1, pad);
  }

  // Quayside (y 10-19): stacked crates, coils of rope, benches, and bollards along the edge.
  quay.rect(2, 12, 2, 2, CRATES).rect(35, 13, 2, 2, CRATES).rect(6, 15, 1, 2, CRATES).rect(33, 16, 2, 1, CRATES);
  for (const [x, y] of [
    [10, 16],
    [29, 16],
    [17, 18],
  ] as const)
    quay.set(x, y, ROPE);
  quay.rect(14, 14, 2, 1, BENCH).rect(24, 14, 2, 1, BENCH);

  // The quay's edge stones (y 19, between the bollards) and the harbour (y 20-23).
  quay.rect(0, 19, 40, 1, EDGE);
  for (const x of [3, 9, 15, 24, 30, 36]) quay.set(x, 19, BOLLARD);
  quay.rect(0, 20, 40, 4, WATER);

  // Near enough to Minnow and the notice board that both are in the first view, even with only 11 rows showing.
  quay.place({ id: 'start', type: 'spawn_point', x: 20, y: 9 });
  // A flickering mote emitter on every lamp, and the quay's music (M5).
  for (const x of LAMP_XS) quay.place({ id: `lamp_${x}`, type: 'emitter', x, y: 3, props: { particles: 'crate-night:p_lamp' } });
  quay.props({ properties: { music: 'crate-night:mus_quay' } });
  return 'Built Gullet Quay: the Customs House front, two signing tables, the notice board, the quayside and the water.';
};
