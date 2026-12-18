/**
 * The Customs Hall tileset (crate-night:ts_hall): honey light on dark
 * brick, scuffed oak, brass rails (docs/art-and-audio.md, Style). Drawn on
 * a 16 px grid and saved at 2x for the game's 32 px tiles. The tile order
 * is the map's: map-scripts/hall.ts and the tileset's tags use these
 * indices, so add new tiles at the end.
 *
 *   node art-scripts/hall.mjs   -> data/art-out/hall.png
 */
import { scaleFor, tileSheet } from './lib/pixelkit.mjs';

const TILE = 32; // flagstone.config.ts tileSize
const GRID = 16; // what we draw on
const SCALE = scaleFor(TILE, GRID); // 2

// Oak floor, three tones, and the seams between planks.
const OAK = '#8a6a44';
const OAK_LIGHT = '#9c7a50';
const OAK_DARK = '#76583a';
const SEAM = '#6c5136';
// Dark brick and its mortar.
const BRICK = '#5a3a36';
const BRICK_LIGHT = '#6e4840';
const MORTAR = '#2e2022';
// Stage boards: a deeper, polished wood.
const STAGE = '#7a4a2c';
const STAGE_LIGHT = '#8e5a36';
const STAGE_DARK = '#643a22';
// Brass for rails, pads and fittings.
const BRASS = '#c9a042';
const BRASS_LIGHT = '#ecd27c';
const BRASS_DARK = '#8a6a22';
// Dark wood for posts, counters and booths.
const DARK_WOOD = '#4a3020';
const DARK_WOOD_LIGHT = '#5e3e28';
const DARK_WOOD_EDGE = '#2e1c12';
// Stone for the plinths.
const STONE = '#8c8478';
const STONE_LIGHT = '#a69e90';
const STONE_DARK = '#6c655c';
// Green baize for the collector, and a lamp's warm glow.
const BAIZE = '#2f5a3e';
const BAIZE_LIGHT = '#3d7050';
const GLOW = '#f2c060';
const SHADOW = '#1a1210';

const sheet = tileSheet({ size: GRID, columns: 4, rows: 4 });

/** Oak planks running left to right, four to a tile; seams stagger so tiles join. */
const oak = (t, seed) => {
  t.speckle(OAK, OAK_LIGHT, OAK_DARK, seed, 0.05);
  // Long grain streaks along each plank.
  for (let j = 0; j < 16; j++) if (j % 4 !== 3) for (let i = 0; i < 16; i++) if ((i * 3 + j * 11 + seed) % 23 === 0) t.rect(i, j, 3, 1, OAK_DARK);
  for (const y of [3, 7, 11, 15]) t.rect(0, y, 16, 1, SEAM);
  // Planks are long: only two butt joints per tile, never at an edge.
  for (const [x, y] of [[11, 4], [4, 12]]) t.rect(x, y, 1, 3, SEAM);
};

sheet.tile((t) => oak(t, 1)); // 0 floor

sheet.tile((t) => { // 1 brick wall (blocks movement and sight)
  t.rect(0, 0, 16, 16, MORTAR);
  for (let row = 0; row < 4; row++)
    for (let x = row % 2 === 0 ? 0 : -4; x < 16; x += 8) {
      const from = Math.max(0, x);
      const to = Math.min(16, x + 7);
      t.rect(from, row * 4, to - from, 3, BRICK);
      t.rect(from, row * 4, to - from, 1, BRICK_LIGHT);
    }
});

sheet.tile((t) => { // 2 stage floor: wide polished boards, top to bottom
  t.speckle(STAGE, STAGE_LIGHT, STAGE_DARK, 3, 0.06);
  for (const x of [0, 8]) t.rect(x, 0, 1, 16, STAGE_DARK);
  for (const x of [1, 9]) t.rect(x, 0, 1, 16, STAGE_LIGHT);
  t.set(4, 5, DARK_WOOD_EDGE);
  t.set(12, 11, DARK_WOOD_EDGE);
});

sheet.tile((t) => { // 3 rail (blocks walking, not sight): brass bar on dark posts over the floor
  oak(t, 4);
  for (const x of [1, 13]) {
    t.rect(x, 4, 2, 11, DARK_WOOD);
    t.rect(x, 4, 1, 11, DARK_WOOD_LIGHT);
    t.rect(x, 15, 2, 1, SHADOW);
  }
  t.rect(0, 4, 16, 2, BRASS);
  t.rect(0, 4, 16, 1, BRASS_LIGHT);
  t.rect(0, 6, 16, 1, BRASS_DARK);
  t.rect(0, 9, 16, 1, BRASS_DARK);
  t.rect(0, 8, 16, 1, BRASS);
});

sheet.tile((t) => { // 4 booth pad: a brass-rimmed square, warmly lit
  oak(t, 5);
  t.rect(2, 2, 12, 12, BRASS_DARK);
  t.rect(3, 3, 10, 10, BRASS);
  t.rect(3, 3, 10, 1, BRASS_LIGHT);
  t.rect(3, 3, 1, 10, BRASS_LIGHT);
  t.rect(5, 5, 6, 6, GLOW);
  t.rect(6, 6, 4, 4, BRASS_LIGHT);
});

sheet.tile((t) => { // 5 booth back: a dark panelled partition behind the pad
  t.rect(0, 0, 16, 16, DARK_WOOD);
  for (const x of [1, 9]) {
    t.rect(x, 2, 6, 11, DARK_WOOD_LIGHT);
    t.rect(x + 1, 3, 4, 9, DARK_WOOD);
  }
  t.rect(0, 0, 16, 1, DARK_WOOD_LIGHT);
  t.rect(0, 14, 16, 2, DARK_WOOD_EDGE);
});

sheet.tile((t) => { // 6 plinth (blocks): a stone block on the floor, where a crate sits
  oak(t, 6);
  t.rect(1, 12, 14, 3, SHADOW);
  t.rect(1, 3, 14, 10, STONE);
  for (let y = 3; y < 13; y++) for (let x = 1; x < 15; x++) if ((x * 7 + y * 13) % 17 === 0) t.set(x, y, STONE_DARK);
  t.rect(1, 3, 14, 1, STONE_LIGHT);
  t.rect(1, 3, 1, 10, STONE_LIGHT);
  t.rect(14, 4, 1, 9, STONE_DARK);
  t.rect(1, 12, 14, 1, STONE_DARK);
});

sheet.tile((t) => { // 7 pawn counter (blocks): dark wood with a brass-edged top
  t.rect(0, 0, 16, 16, DARK_WOOD);
  t.rect(0, 0, 16, 5, DARK_WOOD_LIGHT);
  t.rect(0, 5, 16, 1, BRASS);
  for (const x of [2, 7, 12]) t.rect(x, 8, 3, 6, DARK_WOOD_EDGE);
  t.rect(0, 15, 16, 1, SHADOW);
  // A pair of scales on the counter.
  t.rect(7, 1, 2, 3, BRASS_DARK);
  t.rect(4, 1, 8, 1, BRASS);
  t.set(4, 2, BRASS_LIGHT);
  t.set(11, 2, BRASS_LIGHT);
});

sheet.tile((t) => { // 8 collector's table (blocks): green baize on dark wood
  t.rect(0, 0, 16, 16, DARK_WOOD);
  t.rect(0, 0, 16, 11, BAIZE);
  t.rect(0, 0, 16, 1, BAIZE_LIGHT);
  t.rect(0, 11, 16, 1, BRASS);
  t.rect(0, 15, 16, 1, SHADOW);
  // A lorgnette and a calling card left on the baize.
  t.ellipse(5, 5, 2, 2, BRASS);
  t.ellipse(5, 5, 1, 1, BAIZE_LIGHT);
  t.rect(10, 4, 4, 3, '#efe4c8');
});

sheet.tile((t) => { // 9 pawn tile: floor with a brass coin inlaid, where sellers stand
  oak(t, 9);
  t.ellipse(7.5, 7.5, 5, 5, BRASS_DARK);
  t.ellipse(7.5, 7.5, 4, 4, BRASS);
  t.rect(6, 5, 1, 6, BRASS_LIGHT);
  t.rect(8, 5, 2, 1, BRASS_LIGHT);
});

sheet.tile((t) => { // 10 collector tile: a green runner on the floor
  oak(t, 10);
  t.rect(1, 1, 14, 14, BAIZE);
  t.rect(1, 1, 14, 1, BAIZE_LIGHT);
  for (let x = 2; x < 14; x += 3) {
    t.set(x, 0, BRASS);
    t.set(x, 15, BRASS);
  }
});

sheet.tile((t) => { // 11 signing pad (unused in the hall since M3): a slate-blue mat
  oak(t, 11);
  t.rect(2, 2, 12, 12, '#3e5a78');
  t.rect(3, 3, 10, 1, '#5a7898');
});

sheet.tile((t) => { // 12 door, closed (blocks): heavy double doors with iron bands
  t.rect(0, 0, 16, 16, DARK_WOOD);
  for (let x = 1; x < 16; x += 3) t.rect(x, 0, 1, 16, DARK_WOOD_LIGHT);
  t.rect(7, 0, 2, 16, DARK_WOOD_EDGE);
  for (const y of [3, 12]) t.rect(0, y, 16, 1, '#3a3a40');
  t.set(6, 8, BRASS_LIGHT);
  t.set(9, 8, BRASS_LIGHT);
});

sheet.tile((t) => { // 13 door, open (Closing): the night outside through the frame
  t.rect(0, 0, 16, 16, '#141a2a');
  t.rect(0, 0, 2, 16, DARK_WOOD);
  t.rect(14, 0, 2, 16, DARK_WOOD);
  t.rect(2, 13, 12, 3, '#3a3f4a');
  t.set(6, 4, '#f2d888');
  t.set(11, 6, '#c8d0e8');
});

sheet.canvas.save('data/art-out/hall.png', SCALE);
