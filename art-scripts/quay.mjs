/**
 * Gullet Quay's tileset (crate-night:ts_quay): deep blue night, wet
 * cobbles, yellow lamp pools, black water (docs/art-and-audio.md, Style).
 * Drawn on a 16 px grid and saved at 2x. Tiles 0 to 13 are the map's
 * (map-scripts/quay.ts uses index + 1); 14 and 15 are the second frames
 * of the lamp and the water, animated at import.
 *
 *   node art-scripts/quay.mjs   -> data/art-out/quay.png
 */
import { noise, scaleFor, tileSheet } from './lib/pixelkit.mjs';

const TILE = 32; // flagstone.config.ts tileSize
const GRID = 16;
const SCALE = scaleFor(TILE, GRID); // 2

// Wet cobbles at night: blue-grey stones, dark joints, a few wet highlights.
const COBBLE = '#3e4658';
const COBBLE_LIGHT = '#566078';
const COBBLE_DARK = '#2c3242';
const JOINT = '#1c2130';
const WET = '#8090b0';
// The Customs House front: dark brick in the night.
const BRICK = '#4a3036';
const BRICK_LIGHT = '#5e3c42';
const MORTAR = '#20161c';
// Wood, rope and iron.
const WOOD = '#5a3c26';
const WOOD_LIGHT = '#74502f';
const WOOD_DARK = '#3a2618';
const IRON = '#2a2c34';
const IRON_LIGHT = '#4a4e5a';
const ROPE = '#b09868';
const ROPE_DARK = '#7a6640';
// Lamp light and paper.
const FLAME = '#ffd35c';
const FLAME_HOT = '#fff3c0';
const POOL = '#6a6248';
const PAPER = '#e8dcc0';
const INK = '#2b2118';
// Water.
const WATER = '#0e1626';
const WATER_LIGHT = '#1e2c48';
const WATER_GLINT = '#46608c';
// Stencil colours for the pads (table A slate blue, table B saffron orange) and the crates.
const SLATE = '#4a6a90';
const SLATE_LIGHT = '#6a8cb4';
const SAFFRON = '#d9822a';
const SAFFRON_LIGHT = '#f0a850';
const PINE = '#b89464';
const PINE_DARK = '#8a6a44';

const sheet = tileSheet({ size: GRID, columns: 4, rows: 4 });

/** Cobbles: rows of rounded stones offset every other row, so tiles join on every side. */
const cobbles = (t, seed) => {
  t.rect(0, 0, 16, 16, JOINT);
  for (let row = 0; row < 4; row++)
    for (let x = row % 2 === 0 ? 0 : -2; x < 16; x += 4) {
      const shade = noise(x + 16, row, seed) < 0.3 ? COBBLE_DARK : noise(x, row + 9, seed) > 0.75 ? COBBLE_LIGHT : COBBLE;
      for (let i = Math.max(0, x); i < Math.min(16, x + 3); i++) t.rect(i, row * 4, 1, 3, shade);
      if (x >= 0 && x < 15 && noise(x, row, seed + 3) > 0.8) t.set(x + 1, row * 4, WET);
    }
};

sheet.tile((t) => cobbles(t, 1)); // 0 cobbles

sheet.tile((t) => { // 1 Customs House brick (blocks movement and sight)
  t.rect(0, 0, 16, 16, MORTAR);
  for (let row = 0; row < 4; row++)
    for (let x = row % 2 === 0 ? 0 : -4; x < 16; x += 8) {
      const from = Math.max(0, x);
      const to = Math.min(16, x + 7);
      t.rect(from, row * 4, to - from, 3, BRICK);
      t.rect(from, row * 4, to - from, 1, BRICK_LIGHT);
    }
});

sheet.tile((t) => { // 2 Customs House doors (decorative, block): tall panelled doors, warm light under them
  t.rect(0, 0, 16, 16, WOOD_DARK);
  for (const x of [1, 9]) {
    t.rect(x, 1, 6, 13, WOOD);
    t.rect(x + 1, 2, 4, 5, WOOD_LIGHT);
    t.rect(x + 1, 8, 4, 5, WOOD_LIGHT);
  }
  t.rect(7, 0, 2, 16, IRON);
  t.rect(0, 15, 16, 1, FLAME);
});

/** A lamp post on cobbles, with a pool of light; `tall` is the flame's shape (two frames). */
const lamp = (t, tall) => {
  cobbles(t, 4);
  t.ellipse(7.5, 13, 6, 2.5, POOL);
  t.rect(7, 4, 2, 11, IRON);
  t.rect(7, 4, 1, 11, IRON_LIGHT);
  t.rect(5, 14, 6, 2, IRON);
  t.rect(5, 0, 6, 1, IRON);
  t.rect(5, 1, 1, 4, IRON);
  t.rect(10, 1, 1, 4, IRON);
  t.rect(6, 1, 4, 4, FLAME);
  if (tall) t.rect(7, 1, 2, 3, FLAME_HOT);
  else t.rect(7, 2, 2, 2, FLAME_HOT);
  t.rect(5, 5, 6, 1, IRON);
};
sheet.tile((t) => lamp(t, true)); // 3 lamp post (blocks)

/** A signing pad: a mat in its table's stencil colour, with a painted number plate. */
const pad = (t, base, light, seed) => {
  cobbles(t, seed);
  t.rect(1, 1, 14, 14, base);
  t.rect(1, 1, 14, 1, light);
  t.rect(1, 1, 1, 14, light);
  t.rect(5, 6, 6, 4, PAPER);
  t.rect(6, 7, 4, 2, INK);
};
sheet.tile((t) => pad(t, SLATE, SLATE_LIGHT, 5)); // 4 signing pad, table A
sheet.tile((t) => pad(t, SAFFRON, SAFFRON_LIGHT, 6)); // 5 signing pad, table B

sheet.tile((t) => { // 6 signing table (blocks): a trestle with a ledger and an inkpot
  cobbles(t, 7);
  t.rect(0, 3, 16, 9, WOOD);
  t.rect(0, 3, 16, 1, WOOD_LIGHT);
  t.rect(0, 11, 16, 1, WOOD_DARK);
  t.rect(1, 12, 2, 3, WOOD_DARK);
  t.rect(13, 12, 2, 3, WOOD_DARK);
  t.rect(4, 5, 6, 4, PAPER);
  t.rect(7, 5, 1, 4, '#b0a488');
  t.rect(11, 5, 2, 2, INK);
});

sheet.tile((t) => { // 7 notice board (blocks): a framed board of posted bills
  cobbles(t, 8);
  t.rect(7, 12, 2, 4, WOOD_DARK);
  t.rect(1, 1, 14, 11, WOOD_DARK);
  t.rect(2, 2, 12, 9, WOOD);
  t.rect(3, 3, 4, 5, PAPER);
  t.rect(8, 3, 5, 3, PAPER);
  t.rect(8, 7, 4, 3, '#d8c8a0');
  for (const y of [4, 6]) t.rect(4, y, 2, 1, INK);
  t.rect(9, 4, 3, 1, INK);
  t.set(5, 3, '#c04030');
  t.set(10, 3, '#c04030');
});

sheet.tile((t) => { // 8 bollard (blocks and blocks sight): a squat iron post
  cobbles(t, 9);
  t.ellipse(7.5, 12, 5, 2.5, JOINT);
  t.rect(4, 4, 8, 9, IRON);
  t.rect(4, 4, 2, 9, IRON_LIGHT);
  t.ellipse(7.5, 4, 4, 2, IRON_LIGHT);
  t.ellipse(7.5, 4, 2, 1, IRON);
});

sheet.tile((t) => { // 9 stacked crates (blocks): pale pine with stencil bars
  cobbles(t, 10);
  for (const [x, y, w, h, stencil] of [[1, 6, 8, 9, SLATE], [8, 8, 7, 7, SAFFRON], [3, 1, 8, 6, '#3a3a3a']]) {
    t.rect(x, y, w, h, PINE);
    t.rect(x, y, w, 1, '#d4b080');
    t.rect(x, y + h - 1, w, 1, PINE_DARK);
    t.rect(x + w - 1, y, 1, h, PINE_DARK);
    t.rect(x + 2, y + Math.floor(h / 2), w - 4, 1, stencil);
  }
});

sheet.tile((t) => { // 10 coil of rope (blocks)
  cobbles(t, 11);
  t.ellipse(7.5, 8.5, 6, 5, ROPE_DARK);
  t.ellipse(7.5, 8.5, 5, 4, ROPE);
  t.ellipse(7.5, 8.5, 3, 2.5, ROPE_DARK);
  t.ellipse(7.5, 8.5, 2, 1.5, ROPE);
  t.ellipse(7.5, 8.5, 1, 0.6, JOINT);
  t.rect(12, 10, 3, 1, ROPE);
});

sheet.tile((t) => { // 11 bench (blocks): planks on iron legs
  cobbles(t, 12);
  t.rect(0, 6, 16, 4, WOOD);
  t.rect(0, 6, 16, 1, WOOD_LIGHT);
  t.rect(0, 8, 16, 1, WOOD_DARK);
  for (const x of [2, 12]) t.rect(x, 10, 2, 4, IRON);
});

/** Water: dark swell with a few glints that move between the two frames. */
const water = (t, frame) => {
  t.speckle(WATER, WATER_LIGHT, WATER, 13 + frame, 0.1);
  for (const [x, y] of frame === 0 ? [[2, 3], [10, 6], [5, 11], [13, 13]] : [[4, 3], [12, 6], [7, 11], [1, 13]]) {
    t.rect(x, y, 2, 1, WATER_GLINT);
  }
};
sheet.tile((t) => water(t, 0)); // 12 water (blocks)

sheet.tile((t) => { // 13 quay edge stones: big dressed blocks along the water
  t.rect(0, 0, 16, 16, JOINT);
  for (const [x, y, w, h] of [[0, 0, 7, 7], [8, 0, 8, 7], [0, 8, 10, 8], [11, 8, 5, 8]]) {
    t.rect(x, y, w, h, COBBLE);
    t.rect(x, y, w, 1, COBBLE_LIGHT);
    t.rect(x, y + h - 1, w, 1, COBBLE_DARK);
  }
});

sheet.tile((t) => lamp(t, false)); // 14 lamp post, second flame frame
sheet.tile((t) => water(t, 1)); // 15 water, second frame

sheet.canvas.save('data/art-out/quay.png', SCALE);
