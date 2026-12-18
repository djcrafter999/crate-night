import { readdirSync, readFileSync } from 'node:fs';
import type { EntityId } from '@flagstone-engine/schema';
import type { TestWorld } from '@flagstone-engine/testkit';
import { game } from './game-copy.ts';
import { type Bot, type ClockData, clockEvents } from './hall.ts';

/** What a bot strategy sees of a lot: its public hints only. */
export interface LotHints {
  size: string;
  stencil: string;
  weight: number;
  smell: string;
  opening: number;
}

/** A bidding and selling strategy for a test bot. */
export interface Strategy {
  readonly name: string;
  /** The most it will pay for a lot (below the opening price: it stays off its pad); `items` is its inspect's count, if any. */
  ceiling(lot: LotHints, items?: number): number;
  /** Sells everything to the pawnbroker at each Sell break and Last Call. */
  readonly sells: boolean;
  /** Inspects one crate each Preview (the first large one, else lot 1) before bidding (R13). */
  readonly inspects?: boolean;
  /** Its sealed bid for the Quiet Crate (R29), or null for none; capped at its coin by the caller. */
  sealed?(lot: LotHints, items?: number): number | null;
}

/** Never steps onto its pad, and never bids in the Last Lot. */
export const neverBid = (): Strategy => ({ name: 'never bid', ceiling: () => 0, sells: false });
/** Bids up to a fixed price on every lot, the Quiet Crate included. */
export const fixedCeiling = (max: number, sells = true): Strategy => ({ name: `fixed ${max}`, ceiling: () => max, sells, sealed: () => max });
/**
 * Bids up to the origin's expected value for the crate's size (from the
 * manifests, as the regulars' guide will), times `factor`. With `inspects`
 * it reads its inspect: a count above the crate's rolls times 1.5 raises
 * the ceiling by a fifth, a count of exactly one item a roll lowers it by a
 * tenth. Its sealed bid is the Quiet Crate's guide times `factor`.
 */
export const expectedValue = (factor = 1, sells = true, inspects = false): Strategy => {
  const guide = guides();
  const ceiling = (l: LotHints, items?: number): number => {
    const quiet = l.weight === 30 && l.stencil === 'no stencil' && guide.has('quiet');
    const base = (quiet ? guide.get('quiet')! : (guide.get(`${l.stencil}/${l.size}`) ?? 0)) * factor;
    const rolls = quiet ? 1 : l.size === 'large' ? 4 : 2;
    const read = items === undefined ? 1 : items > rolls * 1.5 ? 1.2 : items <= rolls ? 0.9 : 1;
    return Math.floor(base * read);
  };
  return {
    name: `expected value x${factor}${inspects ? ', inspects' : ''}`,
    ceiling,
    sells,
    inspects,
    sealed: (l, items) => ceiling(l, items),
  };
};

/** Expected value of each stencil and size from content/: rolls x the mean value of one roll. */
export function guides(): Map<string, number> {
  const read = (dir: string) => readdirSync(`${game}/content/${dir}`).map((f) => JSON.parse(readFileSync(`${game}/content/${dir}/${f}`, 'utf8')));
  const values = new Map<string, number>();
  for (const file of read('items')) for (const i of file as { id: string; value: number }[]) values.set(`crate-night:${i.id}`, i.value);
  const sizes = read('crate_size') as { name: string; rolls: number }[];
  const out = new Map<string, number>();
  const perRollOf = (manifest: { item: string; weight: number; min: number; max: number }[]) => {
    const total = manifest.reduce((n, r) => n + r.weight, 0);
    return manifest.reduce((v, r) => v + (r.weight / total) * (values.get(r.item) ?? 0) * ((r.min + r.max) / 2), 0);
  };
  for (const q of read('quiet_crate') as { rolls?: number; manifest: { item: string; weight: number; min: number; max: number }[] }[])
    out.set('quiet', perRollOf(q.manifest) * (q.rolls ?? 1));
  for (const o of read('origin') as { stencil: string | null; manifest: { item: string; weight: number; min: number; max: number }[] }[]) {
    const total = o.manifest.reduce((n, r) => n + r.weight, 0);
    const perRoll = o.manifest.reduce((v, r) => v + (r.weight / total) * (values.get(r.item) ?? 0) * ((r.min + r.max) / 2), 0);
    for (const s of sizes) out.set(`${o.stencil ?? 'no stencil'}/${s.name}`, perRoll * s.rolls);
  }
  return out;
}

/** The ledger of one seat during a match: what it paid and what it got from sales. */
export interface Ledger {
  paid: number;
  sold: number;
  won: number;
}

const step = (price: number) => (price < 60 ? 2 : price < 150 ? 5 : 10);

/**
 * Plays a whole match with these bots and strategies until Closing: each
 * Call they step onto their pads if the lot's opening is within their
 * ceiling, each step they step off once the next price would pass it, and
 * at selling phases the sellers walk to the pawn counter and sell all.
 */
export async function playMatch(world: TestWorld, seats: readonly { bot: Bot; strategy: Strategy }[]): Promise<Map<string, Ledger>> {
  const auction = world.server.modules.use('auction');
  const inventory = world.server.modules.use('inventory');
  const shops = world.server.modules.use('shops');
  const ledgers = new Map(seats.map((s) => [s.bot.self().name!, { paid: 0, sold: 0, won: 0 }]));
  const counted = new Set<string>();
  /** What each bot learned by inspecting: "name round/lot" to the item count. */
  const counts = new Map<string, number>();
  let sellingIn = '';
  for (let guard = 0; guard < 40_000; guard++) {
    const m = auction.match();
    if (m === null || m.phase === 'closing') break;
    const lot = m.lot > 0 ? auction.lots()[m.lot - 1]?.hints : undefined;
    const actions: Promise<unknown>[] = [];
    for (const [i, { bot, strategy }] of seats.entries()) {
      const id = bot.self().id as EntityId;
      const seat = m.seatViews.find((s) => s.entity === id)!;
      const padX = 14 + 2 * (seat.booth - 1);
      const onPad = bot.self().x === padX && bot.self().y === 9;
      const inBooth = bot.self().x === padX && bot.self().y === 10;
      const name = bot.self().name!;
      const known = lot === undefined ? undefined : counts.get(`${name} ${m.round}/${m.lot}`);
      // R13: in a Preview an inspecting bot walks to one crate, leans in and remembers the count.
      if ((m.phase === 'preview' || m.phase === 'last_preview') && strategy.inspects === true && !counted.has(`inspect ${name} ${m.round}`)) {
        counted.add(`inspect ${name} ${m.round}`);
        const lots = auction.lots();
        const target = lots.find((l) => l.hints.size === 'large') ?? lots[0];
        if (target !== undefined)
          actions.push(
            (async () => {
              const crate = bot.entities().find((e) => {
                const tag = e.components['auction:crate'] as { round: number; lot: number } | undefined;
                return tag?.round === m.round && tag.lot === target.hints.lot;
              });
              if (crate === undefined) return;
              // The tile south of the crate, one column over per seat so bots do not queue for one tile.
              const dx = [-1, 0, 1][i % 3]!;
              if (!(await bot.moveTo(crate.x + dx, crate.y + 1)).ok) return;
              if (!(await bot.intent('auction:inspect', { entity: crate.id })).ok) return;
              for (let k = 0; k < 80; k++) {
                const got = bot.events().find((e) => e.name === 'auction:inspect' && (e.data as { round: number }).round === m.round);
                if (got !== undefined) {
                  counts.set(`${name} ${m.round}/${target.hints.lot}`, (got.data as { items: number }).items);
                  return;
                }
                await world.advance({ ticks: 1 });
              }
            })(),
          );
      }
      // R29: one sealed bid, capped at its coin.
      if (m.phase === 'sealed_bid' && lot !== undefined && strategy.sealed !== undefined && !counted.has(`sealed ${name}`)) {
        counted.add(`sealed ${name}`);
        const want = strategy.sealed(lot, known);
        const amount = want === null ? null : Math.min(want, inventory.currency(id));
        if (amount !== null && amount >= lot.opening) actions.push(bot.intent('auction:bid', { amount }));
      }
      if (m.phase === 'call' && lot !== undefined && !onPad && inBooth && strategy.ceiling(lot, known) >= lot.opening && !bot.self().moving)
        actions.push(bot.step('north'));
      if (m.phase === 'clock' && onPad && lot !== undefined && !bot.self().moving) {
        const c: ClockData | undefined = clockEvents(bot, m.round, m.lot).at(-1);
        if (c !== undefined && c.price + step(c.price) > strategy.ceiling(lot, known)) actions.push(bot.step('south'));
      }
      if (m.phase === 'reveal' && onPad && !bot.self().moving) actions.push(bot.step('south'));
      if ((m.phase === 'sell_break' || m.phase === 'last_call') && strategy.sells) {
        const key = `${m.phase}${m.round}/${i}`;
        if (sellingIn !== `${m.phase}${m.round}`) sellingIn = `${m.phase}${m.round}`;
        if (!counted.has(key)) {
          counted.add(key);
          actions.push(
            (async () => {
              await bot.moveTo(39, 16 + i);
              await world.advance({ ticks: 2 });
              const slots = (bot.self().components['inventory:bag'] as { slots: ({ item: string; count: number } | null)[] }).slots;
              for (const [slot, stack] of slots.entries()) {
                if (stack === null || shops.offer('crate-night:pawnbroker', stack.item) === undefined) continue;
                const before = inventory.currency(id);
                await bot.intent('shops:sell', { slot, count: stack.count });
                ledgers.get(bot.self().name!)!.sold += inventory.currency(id) - before;
              }
            })(),
          );
        }
      }
    }
    if (actions.length > 0) await Promise.all(actions);
    await world.advance({ ticks: 1 });
    // Prices paid, from the Reveals every seat receives.
    for (const e of seats[0]!.bot.events()) {
      if (e.name !== 'auction:reveal') continue;
      const r = e.data as { round: number; lot: number; winner: string | null; price: number; duty?: number };
      const key = `reveal ${r.round}/${r.lot}`;
      if (r.winner === null || counted.has(key)) continue;
      counted.add(key);
      const l = ledgers.get(r.winner)!;
      // R35: a Customs Duty round's winner pays the duty too.
      l.paid += r.price + (r.duty ?? 0);
      l.won += 1;
    }
  }
  return ledgers;
}
