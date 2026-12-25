/**
 * Crate Night's people and crates, drawn on a 16 px grid and saved at 2x:
 *
 * - data/art-out/figures.png: the 9 figures (crate-night:spr_figures), one
 *   row each, two idle frames (standing, then a breath lower). Row order is
 *   the sprite's animations: vole, penhallow, harrow, oyelaran, minnow,
 *   pell, rook, sal, tobias.
 * - data/art-out/character.png: the player character (crate-night:character),
 *   4 rows (south, west, east, north) of 3 frames (stand, step, step).
 * - data/art-out/character_booth_1.png to character_booth_8.png: the same
 *   character in its booth's colour (crate-night:character_booth_<n>).
 * - data/art-out/crate_small.png and crate_large.png: idle, then four crack
 *   frames (R22: the crate opens at the Reveal).
 *
 * Shapes are rows of letters; colours are in the palettes. A figure is the
 * shared body with its own palette and a few rows replaced (hat, beard,
 * shawl), so the cast reads as one family.
 *
 *   node art-scripts/figures.mjs
 */
import { Canvas, frameSheet, mirror, scaleFor } from './lib/pixelkit.mjs';

const TILE = 32; // flagstone.config.ts tileSize
const GRID = 16;
const SCALE = scaleFor(TILE, GRID); // 2
const OUT = 'data/art-out';

const OUTLINE = '#1d1719';
const SKIN = '#e0b48c';
const SKIN_DARK = '#a8704c';
const EYE = '#1d1719';

/** The shared body facing south: k outline, H hair, s skin, e eye, c coat, w shirt, p trousers, b boots. */
const BODY = [
  '................', // 0
  '................', // 1
  '................', // 2
  '......kkkk......', // 3
  '.....kHHHHk.....', // 4
  '....kHssssHk....', // 5
  '....ksessesk....', // 6
  '....kssssssk....', // 7
  '.....kssssk.....', // 8
  '....kccwwcck....', // 9
  '...kcccwwccck...', // 10
  '..kscccwwcccsk..', // 11
  '...kcccwwccck...', // 12
  '....kcccccck....', // 13
  '....kppkkppk....', // 14
  '....kbbkkbbk....', // 15
];

/** Rows replaced by index: the figure's hat, hair or clothes. */
const withRows = (rows, replace) => rows.map((r, i) => replace[i] ?? r);

/** Two idle frames: standing, and a breath lower (the feet stay put). */
const idle = (rows) => [rows, ['................', ...rows.slice(0, 13), rows[14], rows[15]]];

const check = (name, rows) => {
  for (const [i, r] of rows.entries()) if (r.length !== 16) throw new Error(`${name} row ${i} is ${r.length} wide`);
  if (rows.length !== 16) throw new Error(`${name} has ${rows.length} rows`);
  return rows;
};

const TOP_HAT = { 0: '.....kkkkkk.....', 1: '.....kTTTTk.....', 2: '.....kTTTTk.....', 3: '.....kRRRRk.....', 4: '...kkkkkkkkkk...' };
const TRICORN = { 2: '..k..........k..', 3: '..kTkkkkkkkkTk..', 4: '..kTTTTTTTTTTk..' };
const BIG_CAP = { 3: '....kkkkkkk.....', 4: '...kTTTTTTTk....', 5: '...kTTTTTTTTkk..' };
const BONNET = { 3: '....kkkkkkkk....', 4: '...kTTTTTTTTk...', 5: '...kTssssssTk...' };
const BOWLER = { 2: '.....kkkkkk.....', 3: '....kTTTTTTk....', 4: '...kkkkkkkkkk...' };
const HEADWRAP = { 2: '.....kkkkkk.....', 3: '....kTTRRTTk....', 4: '...kTTTTTTTTk...' };

/** The cast: palette and replaced rows. */
const FIGURES = [
  {
    name: 'vole', // Augustin Vole, auctioneer: top hat, black tailcoat, red waistcoat
    rows: withRows(BODY, { ...TOP_HAT, 9: '....kccRRcck....', 10: '...kcccRRccck...', 12: '...kcccRRccck...' }),
    palette: { T: '#2a2430', R: '#b8323a', H: '#3a2a20', c: '#24202c', w: '#efe4c8', p: '#3a3440', b: '#1d1719' },
  },
  {
    name: 'penhallow', // Gus Penhallow, pawnbroker: bald, brass loupe, long cream apron
    rows: withRows(BODY, { 4: '.....ksssskk....', 6: '....ksesslLk....', 10: '...kcaaaaaack...', 11: '..kscaaaaaacsk..', 12: '...kcaaaaaack...', 13: '....kaaaaaak....' }),
    palette: { H: SKIN, l: '#c9a042', L: '#ecd27c', c: '#5a4a3a', w: '#c8b890', a: '#e8dcc0', p: '#4a3a2c', b: '#2a1c14' },
  },
  {
    name: 'harrow', // Inspector Corwin Harrow: tricorn, long grey-blue coat to the boots
    rows: withRows(BODY, { ...TRICORN, 9: '....kcccccck....', 10: '...kccGccGcck...', 12: '...kcccccccck...', 13: '...kccccccccck..', 14: '....kcckkcck....' }),
    palette: { T: '#1c2030', G: '#c9a042', H: '#2a2428', c: '#3a4458', w: '#3a4458', p: '#2a3040', b: '#141018' },
  },
  {
    name: 'oyelaran', // Madame Ines Oyelaran, collector: headwrap, violet shawl, gold lorgnette
    rows: withRows(BODY, { ...HEADWRAP, 6: '....ksesseGk....', 9: '...kSSSSSSSSk...', 10: '..kSSSSSSSSSSk..', 11: '..ksSScccccSsk..', 13: '...kcccccccck...', 14: '...kcccccccck...' }),
    palette: { T: '#6a3a8a', R: '#e8b840', S: '#8a4aa8', G: '#e8c050', s: '#8a5a3c', H: '#2a1c14', c: '#2f5a3e', w: '#2f5a3e', p: '#2f5a3e', b: '#1d1719' },
  },
  {
    name: 'minnow', // Minnow, the quay's runner: oversized cap, patched jacket, short trousers
    rows: withRows(BODY, { ...BIG_CAP, 9: '....kccwwcck....', 13: '....kpppppk.....', 14: '....kssks.sk....', 15: '....kbbk.kbbk...' }),
    palette: { T: '#3a6a8a', H: '#7a4a2a', c: '#8a6a3a', w: '#d8c8a0', p: '#4a5a6a', b: '#2a1c14' },
  },
  {
    name: 'pell', // Old Pell, a regular: grey hair and beard, sea-green pea coat
    rows: withRows(BODY, { 7: '....kgsssssgk...', 8: '.....kggggk.....' }),
    palette: { H: '#b8b8b0', g: '#c8c8c0', c: '#2f5a50', w: '#d8d0c0', p: '#2a2c34', b: '#1d1719' },
  },
  {
    name: 'rook', // Nan Rook, a regular: bonnet and a mustard shawl over a long skirt
    rows: withRows(BODY, { ...BONNET, 9: '...kSSSSSSSSk...', 10: '..kSSSSSSSSSSk..', 13: '...kccccccccck..', 14: '...kcccccccck...' }),
    palette: { T: '#3a2c3a', S: '#c8a040', c: '#4a3a4a', w: '#4a3a4a', H: '#9a9a9a', p: '#4a3a4a', b: '#1d1719' },
  },
  {
    name: 'sal', // Sal, a regular: dark curls, red scarf, rose coat
    rows: withRows(BODY, { 3: '.....kkkkkk.....', 4: '....kHHHHHHk....', 5: '...kHHssssHHk...', 8: '.....kRRRRk.....', 9: '....kRRRRcck....' }),
    palette: { H: '#2a1c18', R: '#c8323a', c: '#b8687a', w: '#efe4c8', p: '#3a2c34', b: '#1d1719' },
  },
  {
    name: 'tobias', // Tobias, a regular: bowler hat, grey suit, a watch chain
    rows: withRows(BODY, { ...BOWLER, 11: '..kscccwGcccsk..' }),
    palette: { T: '#2a2a2e', G: '#e8c050', H: '#5a3a28', c: '#6a6a72', w: '#d8d8d8', p: '#4a4a52', b: '#1d1719' },
  },
];

const base = { k: OUTLINE, s: SKIN, e: EYE };
const figures = new Canvas(GRID * 2, GRID * FIGURES.length);
for (const [row, f] of FIGURES.entries()) {
  const palette = { ...base, ...f.palette };
  for (const [col, frame] of idle(check(f.name, f.rows)).entries()) figures.art(col * GRID, row * GRID, frame, palette);
}
figures.save(`${OUT}/figures.png`, SCALE);

// The player: a dock hand in a flat cap and a blue jacket; four directions, three frames each.
const CAP = { 3: '.....kkkkkk.....', 4: '....kTTTTTTk....', 5: '....kTTTTTTTk...' };
const south = withRows(BODY, CAP);
const north = withRows(south, { 6: '....kHHHHHHk....', 7: '....kHHHHHHk....', 8: '.....kHHHHk.....', 9: '....kcccccck....', 10: '...kccccccccck..'.slice(0, 16), 11: '..kscccccccccsk.'.slice(0, 16), 12: '...kcccccccck...' });
const west = withRows(south, { 5: '...kTTTTTTTk....', 6: '....kesssssk....', 7: '....ksssssSk....', 11: '...kscccwccck...' });
const legs = [
  { 14: '....kppkkppk....', 15: '....kbbkkbbk....' },
  { 14: '...kppk.kppk....', 15: '...kbbk.kbbk....' },
  { 14: '....kppk.kppk...', 15: '....kbbk.kbbk...' },
];
const walk = (rows) => legs.map((l) => check('character', withRows(rows, l)));
const character = [walk(south), walk(west), walk(west).map(mirror), walk(north)];
const PLAYER = { ...base, T: '#2a3a5a', H: '#5a3a28', S: SKIN_DARK, c: '#3a5a8a', w: '#d8d0c0', p: '#3a3440', b: '#2a1c14' };
frameSheet(character, PLAYER, { size: GRID }).save(`${OUT}/character.png`, SCALE);

// The same character for each booth, west to east: only the jacket (c) and the cap (T, a darker shade) change.
// The shades keep every pair apart for colour-blind players too: check with tools/booth-colours.mjs before changing one.
const BOOTH_COLOURS = [
  { c: '#a7302c', T: '#681e1b' }, // 1 red
  { c: '#d06311', T: '#813d0b' }, // 2 orange
  { c: '#e7c837', T: '#8f7c22' }, // 3 yellow
  { c: '#559d66', T: '#35613f' }, // 4 green
  { c: '#1cd9dd', T: '#118789' }, // 5 teal
  { c: '#2a66ef', T: '#1a3f94' }, // 6 blue
  { c: '#7a4784', T: '#4c2c52' }, // 7 violet
  { c: '#f084ae', T: '#95526c' }, // 8 pink
];
for (const [i, colours] of BOOTH_COLOURS.entries()) frameSheet(character, { ...PLAYER, ...colours }, { size: GRID }).save(`${OUT}/character_booth_${i + 1}.png`, SCALE);

// Crates: pale pine with dark ends; a stencil bar in the middle is left blank (the port is shown as a label).
const PINE = { k: '#3a2614', p: '#c8a46c', l: '#e0c08a', d: '#9a7848', n: '#6a4a2a', y: '#e8d080', x: '#7a5a34' };

/** A crate of `w` x `h` pixels sitting on the frame's bottom: idle, then four crack frames. */
const crate = (w, h) => {
  const x0 = Math.floor((16 - w) / 2);
  const y0 = 15 - h;
  const frames = [];
  const box = (c, ox, oy, lid = true) => {
    c.rect(ox + x0, oy + y0, w, h, PINE.k);
    c.rect(ox + x0 + 1, oy + y0 + 1, w - 2, h - 2, PINE.p);
    for (let y = y0 + 3; y < y0 + h - 1; y += 3) c.rect(ox + x0 + 1, oy + y, w - 2, 1, PINE.d);
    c.rect(ox + x0 + 1, oy + y0 + 1, 2, h - 2, PINE.n);
    c.rect(ox + x0 + w - 3, oy + y0 + 1, 2, h - 2, PINE.n);
    if (lid) c.rect(ox + x0 + 1, oy + y0 + 1, w - 2, 1, PINE.l);
  };
  const sheet = new Canvas(16 * 5, 16);
  // 0 idle
  box(sheet, 0, 0);
  // 1 a crack runs across the lid
  box(sheet, 16, 0);
  for (let i = 2; i < w - 2; i++) sheet.set(16 + x0 + i, y0 + 1 + (i % 3 === 0 ? 1 : 0), PINE.k);
  // 2 the lid lifts, straw shows
  box(sheet, 32, 0, false);
  sheet.rect(32 + x0 + 1, y0 + 1, w - 2, 1, PINE.y);
  sheet.rect(32 + x0, y0 - 2, w, 2, PINE.d);
  sheet.rect(32 + x0, y0 - 2, w, 1, PINE.l);
  // 3 the lid falls away, splinters fly
  box(sheet, 48, 0, false);
  sheet.rect(48 + x0 + 1, y0 + 1, w - 2, 2, PINE.y);
  sheet.rect(48 + x0 - 2, y0 - 3, Math.ceil(w / 2), 1, PINE.d);
  for (const [dx, dy] of [[-1, -1], [w, -2], [w + 1, 1], [2, -4]]) sheet.set(48 + x0 + dx, y0 + dy, PINE.l);
  // 4 open: the front boards down, straw spilling
  box(sheet, 64, 0, false);
  sheet.rect(64 + x0 + 1, y0 + 1, w - 2, 3, PINE.y);
  sheet.rect(64 + x0 + 2, y0 + 2, w - 4, 1, PINE.x);
  sheet.rect(64 + x0 - 1, 14, w + 2, 2, PINE.d);
  for (const dx of [0, 3, w - 2]) sheet.set(64 + x0 + dx, y0, PINE.y);
  frames.push(sheet);
  return sheet;
};
crate(10, 9).save(`${OUT}/crate_small.png`, SCALE);
crate(14, 12).save(`${OUT}/crate_large.png`, SCALE);
