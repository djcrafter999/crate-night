import { readFileSync } from 'node:fs';
import { Rng } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { rollContents, valueOf } from '../modules/auction/lots.ts';
import type { CrateSize, Origin } from '../modules/auction/shared.ts';
import { game } from './support/game-copy.ts';

/** docs/content.md, Origin manifests: the planned expected value of each port's small and large crates. */
const PLANNED: Record<string, [number, number]> = {
  northfold: [76, 153],
  saffra: [103, 207],
  kettlemouth: [86, 172],
  lisle: [123, 247],
  gullrock: [71, 143],
  // Planned with the M4 strongbox counted at its average payout.
  unmarked: [154, 308],
};

scenario('the price guide and 2,000 rolled lots per origin and size match the planned values', async (t) => {
  const world = await t.startGame(game);
  const auction = world.server.modules.use('auction');
  const inventory = world.server.modules.use('inventory');
  const read = <T>(path: string): T => JSON.parse(readFileSync(`${game}/content/${path}.json`, 'utf8')) as T;
  const rows: string[] = [];
  for (const [port, [small, large]] of Object.entries(PLANNED)) {
    const origin = read<Origin>(`origin/origin_${port}`);
    for (const [size, planned] of [['small', small], ['large', large]] as const) {
      const sizeId = `crate-night:size_${size}`;
      const { rolls } = read<CrateSize>(`crate_size/size_${size}`);
      const guide = auction.guide(`crate-night:origin_${port}`, sizeId)!;
      const rng = new Rng(2026);
      let total = 0;
      // R36: a locked strongbox counts at its average payout, 66 (the pawnbroker pays nothing for it).
      for (let i = 0; i < 2000; i++) {
        const contents = rollContents(rng, origin, rolls);
        total += valueOf(inventory, contents) + 66 * (contents.get('crate-night:locked_strongbox') ?? 0);
      }
      const mean = total / 2000;
      rows.push(`${port} ${size}: planned ${planned}, guide ${guide.toFixed(1)}, rolled ${mean.toFixed(1)}`);
      expect(Math.abs(guide - planned) / planned, `${port} ${size} guide`).toBeLessThan(0.1);
      expect(Math.abs(mean - planned) / planned, `${port} ${size} rolled vs planned`).toBeLessThan(0.1);
      expect(Math.abs(mean - guide) / guide, `${port} ${size} rolled vs guide`).toBeLessThan(0.1);
    }
  }
  console.log(rows.join('\n'));
});
