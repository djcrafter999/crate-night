/**
 * How far apart the 8 booth colours look, to common colour vision and to the
 * three kinds of colour blindness at full strength (Machado, Oliveira and
 * Fernandes, 2009). Prints the closest pairs of jackets as CIEDE2000
 * differences (about 2 is just visible side by side) and exits 1 if any pair
 * is under 14. With `--picture <file>` it also draws the 8 characters as each
 * kind of vision sees them, a row each.
 *
 *   node tools/booth-colours.mjs [--picture data/booth-colours.png]
 */
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { Canvas } from '../art-scripts/lib/pixelkit.mjs';

const MIN = 14;
const NAMES = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet', 'pink'];
const VISIONS = {
  'common vision': [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  'protanopia (no red cones)': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  'deuteranopia (no green cones)': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  'tritanopia (no blue cones)': [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};

/** An 8-bit RGBA PNG with unfiltered rows, as pixelkit writes them. */
function readPng(file) {
  const png = readFileSync(file);
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const idat = [];
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12)
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') idat.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  const raw = inflateSync(Buffer.concat(idat));
  return { width, height, at: (x, y) => [...raw.subarray(y * (width * 4 + 1) + 1 + x * 4, y * (width * 4 + 1) + 5 + x * 4)] };
}

const linear = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const encoded = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
/** A colour (0 to 255) as a kind of vision sees it, in linear light. */
const seen = (rgb, m) => m.map((row) => Math.min(1, Math.max(0, row.reduce((sum, k, i) => sum + k * linear(rgb[i]), 0))));

function lab([r, g, b]) {
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047);
  const y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b);
  const z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** CIEDE2000. */
function difference([l1, a1, b1], [l2, a2, b2]) {
  const rad = Math.PI / 180;
  const c7 = ((Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2) ** 7;
  const g = 1.5 - 0.5 * Math.sqrt(c7 / (c7 + 25 ** 7));
  const [c1, c2] = [Math.hypot(a1 * g, b1), Math.hypot(a2 * g, b2)];
  const hue = (a, b) => (Math.atan2(b, a * g) / rad + 360) % 360;
  const [h1, h2] = [hue(a1, b1), hue(a2, b2)];
  let dh = h2 - h1;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  const h = (h1 + dh / 2 + 360) % 360;
  const l = (l1 + l2) / 2;
  const c = (c1 + c2) / 2;
  const t = 1 - 0.17 * Math.cos((h - 30) * rad) + 0.24 * Math.cos(2 * h * rad) + 0.32 * Math.cos((3 * h + 6) * rad) - 0.2 * Math.cos((4 * h - 63) * rad);
  const dl = (l2 - l1) / (1 + (0.015 * (l - 50) ** 2) / Math.sqrt(20 + (l - 50) ** 2));
  const dc = (c2 - c1) / (1 + 0.045 * c);
  const dH = (2 * Math.sqrt(c1 * c2) * Math.sin((dh / 2) * rad)) / (1 + 0.015 * c * t);
  const turn = -2 * Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * rad);
  return Math.sqrt(dl ** 2 + dc ** 2 + dH ** 2 + turn * dc * dH);
}

const sheets = NAMES.map((_, i) => readPng(new URL(`../content/sprites/character_booth_${i + 1}.png`, import.meta.url)));
// A jacket pixel of the first frame: drawn at (5, 10) on the 16 px grid, saved at 2x.
const jackets = sheets.map((s) => s.at(10, 20));
let worst = Infinity;
for (const [vision, m] of Object.entries(VISIONS)) {
  const labs = jackets.map((rgb) => lab(seen(rgb, m)));
  const pairs = labs.flatMap((p, i) => labs.slice(i + 1).map((q, j) => ({ pair: `${NAMES[i]} and ${NAMES[i + 1 + j]}`, by: difference(p, q) }))).sort((p, q) => p.by - q.by);
  worst = Math.min(worst, pairs[0].by);
  console.log(`${vision}: ${pairs.slice(0, 3).map((p) => `${p.pair} ${p.by.toFixed(1)}`).join(', ')}`);
}

const out = process.argv.indexOf('--picture');
if (out > 0) {
  const canvas = new Canvas(8 * 36 + 4, 4 * 36 + 4);
  canvas.rect(0, 0, canvas.width, canvas.height, '#8a6a44');
  for (const [row, m] of Object.values(VISIONS).entries())
    for (const [col, s] of sheets.entries())
      for (let y = 0; y < 32; y++)
        for (let x = 0; x < 32; x++) {
          const [r, g, b, a] = s.at(x, y);
          if (a > 0) canvas.set(4 + col * 36 + x, 4 + row * 36 + y, `#${seen([r, g, b], m).map((v) => encoded(v).toString(16).padStart(2, '0')).join('')}`);
        }
  canvas.save(process.argv[out + 1], 4);
}
if (worst < MIN) {
  console.error(`A pair is only ${worst.toFixed(1)} apart (at least ${MIN} wanted).`);
  process.exit(1);
}
