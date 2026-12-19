import { readdirSync, readFileSync } from 'node:fs';
import { Rng } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import type { Hints } from '../modules/auction/lots.ts';
import { ceilingOf, enters, guideFrom } from '../modules/auction/regulars.ts';
import { CrateSizeSchema, OriginSchema, QuietCrateSchema, RegularSchema } from '../modules/auction/shared.ts';
import { game } from './support/game-copy.ts';

const load = <T>(folder: string, parse: (v: unknown) => T): Map<string, T> =>
  new Map(
    readdirSync(`${game}/content/${folder}`)
      .filter((f) => f.endsWith('.json'))
      .map((f) => [`crate-night:${f.replace(/\.json$/, '')}`, parse(JSON.parse(readFileSync(`${game}/content/${folder}/${f}`, 'utf8')))]),
  );

const lot = (over: Partial<Hints>): Hints => ({ lot: 1, round: 1, size: 'large', sizeId: 'crate-night:size_large', stencil: 'SAFFRA', weight: 30, smell: 'spice', opening: 20, ...over });

scenario('the four regulars, in seating order, with their strategies (content.md, Regulars)', async () => {
  const regulars = [...load('regular', (v) => RegularSchema.parse(v)).entries()].sort((a, b) => a[1].order - b[1].order);
  expect(regulars.map(([id, r]) => [id, r.name, r.strategy])).toEqual([
    ['crate-night:reg_pell', 'Old Pell', 'steady'],
    ['crate-night:reg_rook', 'Nan Rook', 'nose'],
    ['crate-night:reg_sal', 'Lucky Sal', 'gambler'],
    ['crate-night:reg_tobias', 'Brother Tobias', 'miser'],
  ]);
  // Each has its line set: two lines each when seated, winning and stepping back.
  for (const [, r] of regulars) {
    const set = JSON.parse(readFileSync(`${game}/content/lines/${r.lines.replace('crate-night:', '')}.json`, 'utf8')) as { lines: { cue: string; text: string }[] };
    for (const cue of ['seated', 'won', 'stepped_back']) expect(set.lines.filter((l) => l.cue === cue), `${r.name} ${cue}`).toHaveLength(2);
    for (const l of set.lines) expect(l.text.startsWith(`${r.name}: `)).toBe(true);
  }
});

scenario("each strategy's ceiling for a sample lot follows content.md", async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const auction = world.server.modules.use('auction');
  const origins = load('origin', (v) => OriginSchema.parse(v));
  const sizes = load('crate_size', (v) => CrateSizeSchema.parse(v));
  const quiet = [...load('quiet_crate', (v) => QuietCrateSchema.parse(v)).values()][0];
  // R36: the strongbox counts at its average payout, as in the module's guide.
  const guideOf = guideFrom(inventory, origins, sizes, quiet, 5, new Map([['crate-night:locked_strongbox', 119]]));

  // The guide comes from the public hints alone and equals the module's guide.
  const saffra = lot({});
  const g = guideOf(saffra);
  expect(g).toBeCloseTo(auction.guide('crate-night:origin_saffra', 'crate-night:size_large')!, 6);
  expect(guideOf(lot({ stencil: 'no stencil', sizeId: 'crate-night:size_small' }))).toBeCloseTo(auction.guide('crate-night:origin_unmarked', 'crate-night:size_small')!, 6);
  // The Quiet Crate's guide is about 318.
  expect(Math.abs(guideOf(lot({ round: 6, stencil: 'no stencil' })) - 318)).toBeLessThan(10);

  const rng = new Rng(7);
  expect(ceilingOf('steady', g, saffra, rng)).toBe(Math.floor(g * 0.85));
  expect(ceilingOf('nose', g, saffra, rng)).toBe(Math.floor(g * 1.3));
  expect(ceilingOf('nose', g, lot({ smell: 'perfume' }), rng)).toBe(Math.floor(g * 1.3));
  expect(ceilingOf('nose', g, lot({ smell: 'rot' }), rng)).toBe(Math.floor(g * 0.5));
  expect(ceilingOf('nose', g, lot({ smell: 'fish' }), rng)).toBe(Math.floor(g * 0.8));
  expect(ceilingOf('miser', g, saffra, rng)).toBe(Math.floor(g * 0.5));
  // The Gambler draws a factor from 0.6 to 1.5 per lot, from the seeded RNG: the same seed gives the same draws.
  const draws = Array.from({ length: 200 }, () => ceilingOf('gambler', 100, saffra, rng));
  expect(Math.min(...draws)).toBeGreaterThanOrEqual(60);
  expect(Math.max(...draws)).toBeLessThanOrEqual(150);
  expect(new Set(draws).size).toBeGreaterThan(40);
  const again = new Rng(7);
  for (let i = 0; i < 6; i++) ceilingOf('steady', g, saffra, again);
  expect(Array.from({ length: 200 }, () => ceilingOf('gambler', 100, saffra, again))).toEqual(draws);
  // Entering: a ceiling at or above the opening price; the Miser always enters.
  expect(enters('steady', 20, 20)).toBe(true);
  expect(enters('steady', 19, 20)).toBe(false);
  expect(enters('miser', 5, 20)).toBe(true);
});
