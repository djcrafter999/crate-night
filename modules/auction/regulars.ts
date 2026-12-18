import type { InventoryApi } from '@flagstone-engine/inventory/shared';
import type { Rng } from '@flagstone-engine/sim';
import { expectedValue, type Hints } from './lots.ts';
import type { Origin, QuietCrate, StrategyId } from './shared.ts';

/**
 * The price guide as a regular reads it (R32): from a lot's public hints
 * alone. The stencil names the port (the Unmarked crates have none), the
 * size gives the rolls; the Quiet Crate (a round past the last) has its own.
 */
export function guideFrom(
  inventory: InventoryApi,
  origins: ReadonlyMap<string, Origin>,
  sizes: ReadonlyMap<string, { rolls: number }>,
  quiet: QuietCrate | undefined,
  rounds: number,
  worth: ReadonlyMap<string, number> = new Map(),
) {
  const byStencil = new Map<string, Origin>();
  for (const o of origins.values()) byStencil.set(o.stencil ?? 'no stencil', o);
  return (hints: Hints): number => {
    if (hints.round > rounds && quiet !== undefined) return expectedValue(inventory, { name: quiet.name, stencil: null, manifest: quiet.manifest }, quiet.rolls, worth);
    const origin = byStencil.get(hints.stencil);
    const size = sizes.get(hints.sizeId);
    return origin === undefined || size === undefined ? 0 : expectedValue(inventory, origin, size.rolls, worth);
  };
}

/** The Nose's factor by smell (content.md, Regulars). */
function noseFactor(smell: string): number {
  if (smell === 'spice' || smell === 'perfume') return 1.3;
  if (smell === 'rot') return 0.5;
  return 0.8;
}

/**
 * A regular's ceiling for one lot, in whole coin (content.md, Regulars):
 * Steady 0.85 x guide; Nose by smell; Gambler a seeded 0.6 to 1.5 drawn per
 * lot; Miser 0.5. `rng` is drawn from only for the Gambler.
 */
export function ceilingOf(strategy: StrategyId, guide: number, hints: Pick<Hints, 'smell'>, rng: Rng): number {
  switch (strategy) {
    case 'steady':
      return Math.floor(guide * 0.85);
    case 'nose':
      return Math.floor(guide * noseFactor(hints.smell));
    case 'gambler':
      return Math.floor(guide * (0.6 + rng.next() * 0.9));
    case 'miser':
      return Math.floor(guide * 0.5);
  }
}

/** Whether a regular enters a lot (R32): its ceiling reaches the opening price; the Miser always enters. */
export function enters(strategy: StrategyId, ceiling: number, opening: number): boolean {
  return strategy === 'miser' || ceiling >= opening;
}
