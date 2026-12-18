import type { Rng } from '@flagstone-engine/sim';
import { pick } from './lots.ts';
import type { StrongboxTable } from './shared.ts';

/** The locked strongbox (content.md, Items): opened from the bag in a selling phase for a hidden roll (R36). */
export const STRONGBOX = 'crate-night:locked_strongbox';

/** The strongbox table's average payout and its roll; undefined without the content. */
export function strongboxOf(tables: ReadonlyMap<string, StrongboxTable>) {
  const table = tables.get('crate-night:strongbox_table') ?? [...tables.values()][0];
  if (table === undefined) return undefined;
  const total = table.entries.reduce((n, e) => n + e.weight, 0);
  return {
    average: table.entries.reduce((v, e) => v + (e.weight / total) * e.coin, 0),
    /** One payout by weight, with the seeded RNG. */
    roll: (rng: Rng): number => pick(rng, table.entries).coin,
  };
}
