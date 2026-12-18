import type { InventoryApi } from '@flagstone-engine/inventory/shared';
import type { Rng } from '@flagstone-engine/sim';
import type { CrateSize, LotDraw, Origin, QuietCrate } from './shared.ts';

/** The smell order of R11, strongest first. */
export const SMELLS = ['rot', 'fish', 'spice', 'perfume', 'tar', 'none'] as const;
export type Smell = (typeof SMELLS)[number];

/** What everyone may know about a lot before its Reveal (R10 to R12). */
export interface Hints {
  /** Lot 1 to 4 within its round. */
  readonly lot: number;
  readonly round: number;
  /** `small` or `large`. */
  readonly size: string;
  readonly sizeId: string;
  /** The port's stencil, or "no stencil". */
  readonly stencil: string;
  /** Exact weight in kg (R10). */
  readonly weight: number;
  /** R11; "damp" for every lot in a Damp Hold round (R35). */
  readonly smell: Smell | 'damp';
  readonly opening: number;
  /** R35, Open Lid: the name of one item drawn from the contents. */
  readonly peek?: string;
}

/** A lot as the server keeps it: the hints, and the contents only the server knows until the Reveal (R9). */
export interface Lot {
  readonly hints: Hints;
  readonly origin: string;
  /** Item ID to count; the same item stacks. Never changes after the roll. */
  readonly contents: ReadonlyMap<string, number>;
}

/** Picks one entry by weight with the seeded RNG. */
export function pick<T extends { weight: number }>(rng: Rng, rows: readonly T[]): T {
  const total = rows.reduce((n, r) => n + r.weight, 0);
  let x = rng.next() * total;
  for (const r of rows) {
    x -= r.weight;
    if (x < 0) return r;
  }
  return rows[rows.length - 1]!;
}

/** Draws the origins and sizes of a round's lots (R8); an origin past its `maxPerRound` is drawn again. */
export function drawRound(rng: Rng, draw: LotDraw, lots: number): { origin: string; size: string }[] {
  const out: { origin: string; size: string }[] = [];
  for (let i = 0; i < lots; i++) {
    let o = pick(rng, draw.origins);
    for (let tries = 0; o.maxPerRound !== undefined && out.filter((l) => l.origin === o.origin).length >= o.maxPerRound; tries++) {
      if (tries > 1000) throw new Error(`lot_draw: cannot draw a lot within maxPerRound`);
      o = pick(rng, draw.origins);
    }
    out.push({ origin: o.origin, size: pick(rng, draw.sizes).size });
  }
  return out;
}

/** Rolls a crate's contents: `rolls` picks of the manifest, each with a count in its range (R9). */
export function rollContents(rng: Rng, origin: Origin, rolls: number): Map<string, number> {
  const contents = new Map<string, number>();
  for (let i = 0; i < rolls; i++) {
    const row = pick(rng, origin.manifest);
    const n = rng.int(row.min, row.max);
    contents.set(row.item, (contents.get(row.item) ?? 0) + n);
  }
  return contents;
}

/** The smell of one item from its `smell_*` tag. */
export function smellOf(inventory: InventoryApi, item: string): Smell {
  const tag = inventory.item(item)?.tags.find((t) => t.startsWith('smell_'));
  const s = tag?.slice('smell_'.length);
  return (SMELLS as readonly string[]).includes(s ?? '') ? (s as Smell) : 'none';
}

/** R10 to R12: weight is tare plus each item's weight times its count; smell the strongest; stencil the port's. */
export function hintsOf(
  inventory: InventoryApi,
  round: number,
  lot: number,
  sizeId: string,
  size: CrateSize,
  origin: Origin,
  contents: ReadonlyMap<string, number>,
): Hints {
  let weight = size.tare;
  let smell = SMELLS.length - 1;
  for (const [item, n] of contents) {
    weight += (inventory.item(item)?.weight ?? 0) * n;
    smell = Math.min(smell, SMELLS.indexOf(smellOf(inventory, item)));
  }
  return {
    lot,
    round,
    size: size.name,
    sizeId,
    stencil: origin.stencil ?? 'no stencil',
    weight: Math.round(weight),
    smell: SMELLS[smell]!,
    opening: size.opening,
  };
}

/**
 * The expected value of a crate from this manifest with `rolls` rolls: rolls
 * times the mean value of one roll (each row's chance times its item's value
 * times its mean count). The regulars' price guide; server side only.
 */
export function expectedValue(inventory: InventoryApi, origin: Origin, rolls: number, worth: ReadonlyMap<string, number> = new Map()): number {
  const total = origin.manifest.reduce((n, r) => n + r.weight, 0);
  const perRoll = origin.manifest.reduce((v, r) => v + (r.weight / total) * (worth.get(r.item) ?? inventory.item(r.item)?.value ?? 0) * ((r.min + r.max) / 2), 0);
  return perRoll * rolls;
}

/** Total value of a lot's contents at the pawnbroker's price (the items' value). */
export function valueOf(inventory: InventoryApi, contents: ReadonlyMap<string, number>): number {
  let v = 0;
  for (const [item, n] of contents) v += (inventory.item(item)?.value ?? 0) * n;
  return v;
}

/**
 * R28: the Quiet Crate's lot. Its contents are rolled from its own manifest;
 * its weight hint is fixed, its smell follows R11 and it has no stencil.
 */
export function rollQuiet(inventory: InventoryApi, rng: Rng, round: number, quiet: QuietCrate, sizeId: string, size: CrateSize): Lot {
  const origin: Origin = { name: quiet.name, stencil: null, manifest: quiet.manifest };
  const rolled = rollContents(rng, origin, quiet.rolls);
  const contents = new Map(rolled);
  for (const a of quiet.always) contents.set(a.item, (contents.get(a.item) ?? 0) + a.count);
  const hints = hintsOf(inventory, round, 1, sizeId, size, origin, contents);
  return { origin: 'crate-night:quiet_crate', contents, hints: { ...hints, weight: quiet.weightHint } };
}
