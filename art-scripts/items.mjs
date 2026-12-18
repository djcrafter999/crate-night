/**
 * The 42 cargo icons (crate-night:spr_items), plus the coin (the currency)
 * and a dropped bundle (the ground sprite). One row of 16 px icons saved at
 * 2x; each icon's animation is named after its item (`wool_bale`, ...).
 * Shapes are drawn with fills, then outlined in one pass, so every icon
 * gets the same one-pixel dark outline (reference/style.md: outline items).
 *
 *   node art-scripts/items.mjs   -> data/art-out/items.png, data/art-out/items.names.json
 */
import { writeFileSync } from 'node:fs';
import { Canvas, scaleFor } from './lib/pixelkit.mjs';

const TILE = 32; // flagstone.config.ts tileSize
const GRID = 16;
const SCALE = scaleFor(TILE, GRID); // 2
const OUTLINE = '#1d1719';

// Materials, three tones each where it matters: base, light, dark.
const C = {
  wool: ['#e8e0d0', '#f8f4ec', '#b8ae9c'],
  rope: ['#8a6a3a', '#a88850', '#5a4224'],
  pine: ['#c8a46c', '#e0c08a', '#9a7848'],
  fur: ['#b8bcc4', '#e0e4ea', '#7a808c'],
  brass: ['#c9a042', '#ecd27c', '#8a6a22'],
  ivory: ['#f0e8d4', '#fffaf0', '#c8bca4'],
  iron: ['#5a5e6a', '#7e8494', '#3a3c46'],
  green: ['#3a9a4a', '#6aca6a', '#246a30'],
  red: ['#c8323a', '#e86a5a', '#8a1c24'],
  sack: ['#b09060', '#c8a878', '#806440'],
  cinnamon: ['#9a5a2c', '#c07a44', '#6a3a1c'],
  glass: ['#a8d0e0', '#e8f8ff', '#6a98b0'],
  amber: ['#c87a2a', '#f0a850', '#8a4a18'],
  saffron: ['#e8902a', '#ffc060', '#a85a14'],
  silk: ['#b8507a', '#e88aa8', '#7a2a50'],
  date: ['#6a4a2a', '#8a6a3a', '#4a3018'],
  mould: ['#7a9a5a', '#a8c080', '#4a6a3a'],
  brick: ['#a8503a', '#c8705a', '#6a2a1c'],
  gold: ['#e8b830', '#fff080', '#a87a10'],
  rose: ['#e8a0b8', '#ffd0e0', '#b0708a'],
  silver: ['#c8ccd4', '#f4f6fa', '#8a8e98'],
  porcelain: ['#f4f4f8', '#ffffff', '#c8ccd8'],
  blue: ['#3a6ab0', '#6a9ae0', '#24447a'],
  fish: ['#a8a088', '#c8c0a8', '#7a7460'],
  wood: ['#7a5a3a', '#9a7a50', '#4a3420'],
  leather: ['#6a4428', '#8a5e3a', '#40281a'],
  pearl: ['#f0ece4', '#ffffff', '#c8c0b4'],
  rot: ['#7a8a4a', '#9aaa60', '#4a5a2a'],
  paper: ['#efe4c8', '#fff8e8', '#c8b890'],
  tar: ['#3a3028', '#5a4a3a', '#201810'],
  marigold: ['#e8a020', '#ffd060', '#a86a10'],
};

const ICONS = [];
/** Adds an icon: `draw(c)` paints on a 16 x 16 canvas; the outline is added after. */
const icon = (name, draw) => ICONS.push({ name, draw });

// Shape helpers on a 16 x 16 canvas.
const shade = (c, x, y, w, h, [base, light, dark]) => {
  c.rect(x, y, w, h, base);
  c.rect(x, y, w, 1, light);
  c.rect(x, y, 1, h, light);
  c.rect(x, y + h - 1, w, 1, dark);
  c.rect(x + w - 1, y, 1, h, dark);
};
const round = (c, cx, cy, r, [base, light, dark]) => {
  c.ellipse(cx, cy, r, r, dark);
  c.ellipse(cx - 0.5, cy - 0.5, r - 0.6, r - 0.6, base);
  c.ellipse(cx - r / 3, cy - r / 3, r / 3, r / 3, light);
};
const bottle = (c, body, cork = C.wood) => {
  shade(c, 4, 6, 8, 8, body);
  shade(c, 6, 3, 4, 3, body);
  c.rect(6, 1, 4, 2, cork[0]);
  c.rect(5, 8, 1, 4, body[1]);
};
const jar = (c, body, lid) => {
  shade(c, 3, 5, 10, 9, body);
  shade(c, 3, 3, 10, 2, lid);
};
const sack = (c, body, tie = C.rope) => {
  c.ellipse(7.5, 10, 6, 5, body[0]);
  c.ellipse(6, 8.5, 2.5, 2, body[1]);
  c.rect(6, 3, 4, 3, body[0]);
  c.rect(5, 5, 6, 1, tie[0]);
  c.rect(5, 2, 6, 1, body[2]);
};
const bar = (c, m) => {
  c.rect(2, 8, 12, 5, m[2]);
  c.rect(3, 6, 10, 4, m[0]);
  c.rect(3, 6, 10, 1, m[1]);
  c.rect(2, 12, 12, 1, m[2]);
};
const bolt = (c, m) => {
  c.ellipse(7.5, 8, 6, 4.5, m[0]);
  for (let y = 5; y < 12; y += 2) c.rect(3, y, 10, 1, m[2]);
  c.ellipse(3, 8, 1.5, 4.5, m[1]);
};

icon('wool_bale', (c) => {
  shade(c, 2, 4, 12, 10, C.wool);
  for (const [x, y] of [[4, 6], [8, 7], [11, 9], [5, 10], [9, 12]]) c.set(x, y, C.wool[2]);
  c.rect(2, 7, 12, 1, C.rope[0]);
  c.rect(2, 11, 12, 1, C.rope[0]);
});
icon('tarred_rope', (c) => {
  c.ellipse(7.5, 8.5, 6.5, 5.5, C.tar[0]);
  c.ellipse(7.5, 8.5, 4.5, 3.5, C.rope[0]);
  c.ellipse(7.5, 8.5, 2.5, 1.5, C.tar[1]);
  c.ellipse(7.5, 8.5, 1, 0.6, C.tar[2]);
});
icon('pine_planks', (c) => {
  for (const y of [4, 8, 12]) shade(c, 1, y, 14, 3, C.pine);
  c.set(5, 9, C.pine[2]);
  c.set(11, 5, C.pine[2]);
});
icon('fox_fur', (c) => {
  c.ellipse(7.5, 9, 6, 4, C.fur[0]);
  c.ellipse(6, 8, 3, 2, C.fur[1]);
  c.rect(1, 5, 3, 3, C.fur[0]);
  c.set(2, 5, C.fur[2]);
  c.rect(12, 11, 3, 2, C.fur[2]);
  c.set(14, 13, C.fur[1]);
});
icon('ship_lantern', (c) => {
  c.rect(6, 1, 4, 1, C.iron[0]);
  shade(c, 4, 3, 8, 2, C.brass);
  shade(c, 4, 5, 8, 7, C.glass);
  c.rect(6, 7, 4, 3, C.marigold[1]);
  c.rect(7, 7, 2, 2, '#fff3c0');
  shade(c, 3, 12, 10, 2, C.brass);
});
icon('ivory_comb', (c) => {
  shade(c, 2, 4, 12, 4, C.ivory);
  for (let x = 2; x < 14; x += 2) c.rect(x, 8, 1, 5, C.ivory[0]);
});
icon('anchor_chain', (c) => {
  for (const [x, y] of [[3, 3], [6, 6], [9, 9], [12, 12]]) {
    c.ellipse(x, y, 2.2, 2.2, C.iron[0]);
    c.ellipse(x, y, 1, 1, '#00000000');
    c.set(x, y, '#00000000');
  }
});
icon('stuffed_parrot', (c) => {
  c.ellipse(8, 9, 4, 5, C.green[0]);
  c.ellipse(7, 7, 2, 2, C.green[1]);
  c.ellipse(8, 4, 3, 2.5, C.red[0]);
  c.set(6, 4, OUTLINE);
  c.rect(10, 4, 2, 2, C.gold[0]);
  c.rect(6, 14, 4, 1, C.wood[0]);
  c.rect(10, 11, 2, 3, C.blue[0]);
});
icon('pepper_sack', (c) => {
  sack(c, C.sack);
  for (const [x, y] of [[6, 10], [9, 9], [8, 12]]) c.set(x, y, C.tar[0]);
});
icon('cinnamon_bundle', (c) => {
  for (const x of [3, 6, 9, 12]) shade(c, x, 3, 2, 11, C.cinnamon);
  c.rect(2, 8, 13, 2, C.red[0]);
});
icon('star_anise_jar', (c) => {
  jar(c, C.glass, C.wood);
  c.rect(7, 7, 2, 6, C.cinnamon[0]);
  c.rect(5, 9, 6, 2, C.cinnamon[0]);
  c.set(7, 9, C.cinnamon[2]);
});
icon('saffron_tin', (c) => {
  shade(c, 3, 4, 10, 10, C.saffron);
  c.rect(3, 4, 10, 2, C.red[0]);
  c.rect(5, 8, 6, 3, C.paper[0]);
  c.rect(6, 9, 4, 1, C.red[0]);
});
icon('coffee_pot', (c) => {
  shade(c, 4, 4, 7, 10, C.brass);
  c.rect(5, 2, 5, 2, C.brass[2]);
  c.rect(7, 1, 1, 1, C.brass[1]);
  c.rect(11, 6, 2, 1, C.brass[0]);
  c.rect(12, 6, 1, 5, C.brass[0]);
  c.rect(1, 5, 3, 1, C.brass[0]);
  c.rect(1, 3, 1, 2, C.brass[0]);
});
icon('silk_carpet', (c) => {
  shade(c, 1, 3, 14, 10, C.red);
  c.rect(3, 5, 10, 6, C.blue[0]);
  c.rect(6, 7, 4, 2, C.gold[0]);
  for (let x = 1; x < 15; x += 2) {
    c.set(x, 2, C.gold[1]);
    c.set(x, 13, C.gold[1]);
  }
});
icon('mouldy_dates', (c) => {
  for (const [x, y] of [[4, 9], [8, 8], [11, 10], [6, 12], [10, 13]]) {
    c.ellipse(x, y, 2.4, 1.6, C.date[0]);
    c.set(x - 1, y - 1, C.mould[1]);
  }
  c.set(7, 6, C.mould[0]);
  c.set(12, 7, C.mould[0]);
});
icon('iron_ingot', (c) => bar(c, C.iron));
icon('ballast_bricks', (c) => {
  shade(c, 1, 8, 7, 5, C.brick);
  shade(c, 8, 8, 7, 5, C.brick);
  shade(c, 4, 3, 7, 5, C.brick);
});
icon('cannonball', (c) => round(c, 7.5, 8.5, 5.5, C.iron));
icon('bronze_bell', (c) => {
  c.rect(7, 1, 2, 2, C.brass[2]);
  c.ellipse(7.5, 7, 4.5, 4, C.amber[0]);
  c.rect(3, 7, 10, 5, C.amber[0]);
  c.rect(2, 11, 12, 2, C.amber[2]);
  c.rect(5, 5, 1, 5, C.amber[1]);
  c.rect(7, 13, 2, 2, C.amber[2]);
});
icon('pocket_watch', (c) => {
  c.rect(7, 1, 2, 2, C.gold[0]);
  round(c, 7.5, 9, 5.5, C.gold);
  c.ellipse(7.5, 9, 4, 4, C.porcelain[0]);
  c.rect(7, 6, 1, 4, OUTLINE);
  c.rect(8, 9, 2, 1, OUTLINE);
});
icon('gold_bar', (c) => bar(c, C.gold));
icon('perfume_flask', (c) => {
  c.ellipse(7.5, 10, 5, 4, C.rose[0]);
  c.ellipse(6, 9, 2, 1.5, C.rose[1]);
  c.rect(7, 4, 2, 3, C.glass[0]);
  c.ellipse(7.5, 3, 1.5, 1.5, C.gold[0]);
});
icon('silk_bolt', (c) => bolt(c, C.silk));
icon('porcelain_plate', (c) => {
  c.ellipse(7.5, 8.5, 6.5, 6.5, C.porcelain[2]);
  c.ellipse(7.5, 8.5, 5.5, 5.5, C.porcelain[0]);
  c.ellipse(7.5, 8.5, 3.5, 3.5, C.blue[1]);
  c.ellipse(7.5, 8.5, 2.5, 2.5, C.porcelain[1]);
});
icon('crystal_decanter', (c) => {
  c.ellipse(7.5, 10, 5, 4, C.glass[0]);
  c.rect(6, 4, 4, 3, C.glass[0]);
  c.rect(5, 1, 6, 3, C.glass[1]);
  c.rect(4, 9, 1, 2, '#ffffff');
  c.rect(5, 11, 6, 2, C.amber[0]);
});
icon('opera_glasses', (c) => {
  round(c, 4.5, 9, 3.5, C.brass);
  round(c, 11.5, 9, 3.5, C.brass);
  c.ellipse(4.5, 9, 2, 2, C.glass[0]);
  c.ellipse(11.5, 9, 2, 2, C.glass[0]);
  c.rect(7, 7, 2, 2, C.brass[2]);
  c.rect(12, 2, 1, 4, C.brass[0]);
});
icon('broken_glass', (c) => {
  shade(c, 2, 7, 12, 7, C.pine);
  for (const [x, y, h] of [[4, 3, 4], [7, 2, 5], [10, 4, 3], [12, 5, 2]]) c.rect(x, y, 2, h, C.glass[0]);
  c.set(7, 2, '#ffffff');
});
icon('silver_cutlery', (c) => {
  c.rect(4, 1, 2, 14, C.silver[0]);
  c.rect(3, 1, 1, 4, C.silver[0]);
  c.rect(6, 1, 1, 4, C.silver[0]);
  c.ellipse(11, 4, 2, 3, C.silver[0]);
  c.rect(10, 6, 2, 9, C.silver[0]);
  c.set(10, 3, C.silver[1]);
});
icon('salt_cod', (c) => {
  c.ellipse(7, 8, 6, 3, C.fish[0]);
  c.ellipse(5, 7, 2.5, 1, C.fish[1]);
  c.rect(12, 5, 3, 6, C.fish[2]);
  c.set(3, 7, OUTLINE);
});
icon('oyster_barrel', (c) => {
  c.ellipse(7.5, 8.5, 6, 6.5, C.wood[0]);
  c.rect(2, 4, 12, 1, C.iron[0]);
  c.rect(2, 12, 12, 1, C.iron[0]);
  c.rect(5, 2, 1, 13, C.wood[1]);
  c.ellipse(7.5, 2.5, 4, 1.2, C.pearl[0]);
});
icon('driftwood', (c) => {
  for (let i = 0; i < 12; i++) c.rect(2 + i, 11 - Math.floor(i / 2), 2, 3, i % 3 === 0 ? C.fish[2] : C.fish[0]);
  c.rect(5, 6, 2, 3, C.fish[0]);
});
icon('old_boot', (c) => {
  shade(c, 4, 2, 6, 9, C.leather);
  shade(c, 4, 10, 10, 4, C.leather);
  c.rect(4, 14, 10, 1, C.tar[0]);
  c.set(12, 11, C.leather[1]);
});
icon('ship_in_bottle', (c) => {
  c.ellipse(7.5, 9, 6.5, 4.5, C.glass[0]);
  c.rect(0, 8, 2, 2, C.wood[0]);
  c.rect(5, 10, 6, 2, C.wood[0]);
  c.rect(7, 5, 1, 5, C.wood[2]);
  c.rect(8, 6, 3, 3, C.wool[1]);
  c.rect(12, 7, 1, 1, '#ffffff');
});
icon('brass_sextant', (c) => {
  c.ellipse(7.5, 10, 6, 4, C.brass[0]);
  c.ellipse(7.5, 8, 5, 3, '#00000000');
  for (let y = 0; y < 8; y++) c.set(Math.round(7 - y / 2), 2 + y, C.brass[2]);
  for (let y = 0; y < 8; y++) c.set(Math.round(8 + y / 2), 2 + y, C.brass[2]);
  c.rect(6, 1, 4, 2, C.iron[0]);
});
icon('pearl_pouch', (c) => {
  sack(c, C.leather);
  for (const [x, y] of [[4, 13], [7, 14], [11, 13]]) round(c, x, y, 1.4, C.pearl);
});
icon('spoiled_catch', (c) => {
  c.ellipse(7, 9, 6, 3, C.rot[0]);
  c.rect(12, 6, 3, 6, C.rot[2]);
  c.set(3, 8, OUTLINE);
  for (const [x, y] of [[5, 3], [8, 2], [10, 4]]) c.rect(x, y, 1, 2, C.mould[1]);
});
icon('rum_cask', (c) => {
  c.ellipse(7.5, 8.5, 6.5, 5.5, C.wood[0]);
  c.rect(4, 3, 1, 11, C.iron[0]);
  c.rect(11, 3, 1, 11, C.iron[0]);
  c.ellipse(7.5, 8.5, 1.5, 1.5, C.tar[0]);
  c.set(5, 6, C.wood[1]);
});
icon('customs_seal', (c) => {
  round(c, 7.5, 8.5, 5.5, C.red);
  c.rect(5, 7, 6, 1, C.red[2]);
  c.rect(7, 5, 1, 6, C.red[2]);
  c.rect(6, 13, 4, 2, C.rope[0]);
});
icon('marigold_figurehead', (c) => {
  c.ellipse(8, 5, 3, 3, C.marigold[0]);
  c.ellipse(7, 4, 1.5, 1.5, C.marigold[1]);
  c.rect(6, 8, 5, 6, C.wood[0]);
  c.rect(5, 1, 6, 2, C.marigold[2]);
  for (const [x, y] of [[11, 9], [12, 11], [4, 10]]) c.set(x, y, C.marigold[0]);
});
icon('marigold_ledger', (c) => {
  shade(c, 3, 3, 10, 11, C.tar);
  c.rect(4, 4, 1, 9, C.tar[1]);
  c.rect(3, 8, 10, 1, C.rope[1]);
  c.rect(7, 6, 3, 2, C.marigold[0]);
});
icon('locked_strongbox', (c) => {
  shade(c, 2, 5, 12, 9, C.iron);
  c.rect(2, 7, 12, 1, C.iron[2]);
  shade(c, 6, 8, 4, 4, C.brass);
  c.rect(7, 9, 2, 2, OUTLINE);
});
icon('crate_note', (c) => {
  shade(c, 3, 2, 10, 12, C.paper);
  for (const y of [4, 6, 8, 10]) c.rect(5, y, 6, 1, C.tar[1]);
  c.set(12, 13, C.paper[2]);
});
// The currency and the ground sprite.
icon('coin', (c) => {
  round(c, 7.5, 8.5, 5, C.gold);
  c.rect(7, 6, 1, 5, C.gold[2]);
});
icon('idle', (c) => sack(c, C.sack));

const sheet = new Canvas(GRID * ICONS.length, GRID);
for (const [i, { name, draw }] of ICONS.entries()) {
  const c = new Canvas(GRID, GRID);
  draw(c);
  // One-pixel outline round every filled shape.
  const filled = (x, y) => c.get(x, y)[3] > 0;
  const out = new Canvas(GRID, GRID);
  for (let y = 0; y < GRID; y++)
    for (let x = 0; x < GRID; x++) {
      if (filled(x, y)) out.data.set(c.get(x, y), (y * GRID + x) * 4);
      else if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) out.set(x, y, OUTLINE);
    }
  sheet.blit(out, 0, 0, GRID, GRID, i * GRID, 0);
  if (name === undefined) throw new Error(`icon ${i} has no name`);
}
sheet.save('data/art-out/items.png', SCALE);
writeFileSync('data/art-out/items.names.json', `${JSON.stringify(ICONS.map((x) => x.name))}\n`);
