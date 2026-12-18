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
  /** The most it will pay for a lot (below the opening price: it stays off its pad). */
  ceiling(lot: LotHints): number;
  /** Sells everything to the pawnbroker at each Sell break and Last Call. */
  readonly sells: boolean;
}

/** Never steps onto its pad. */
export const neverBid = (): Strategy => ({ name: 'never bid', ceiling: () => 0, sells: false });
/** Bids up to a fixed price on every lot. */
export const fixedCeiling = (max: number, sells = true): Strategy => ({ name: `fixed ${max}`, ceiling: () => max, sells });
/** Bids up to the origin's expected value for the crate's size (from the manifests, as the regulars' guide will). */
export const expectedValue = (factor = 1, sells = true): Strategy => {
  const guide = guides();
  return { name: `expected value x${factor}`, ceiling: (l) => Math.floor((guide.get(`${l.stencil}/${l.size}`) ?? 0) * factor), sells };
};

/** Expected value of each stencil and size from content/: rolls x the mean value of one roll. */
export function guides(): Map<string, number> {
  const read = (dir: string) => readdirSync(`${game}/content/${dir}`).map((f) => JSON.parse(readFileSync(`${game}/content/${dir}/${f}`, 'utf8')));
  const values = new Map<string, number>();
  for (const file of read('items')) for (const i of file as { id: string; value: number }[]) values.set(`crate-night:${i.id}`, i.value);
  const sizes = read('crate_size') as { name: string; rolls: number }[];
  const out = new Map<string, number>();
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
      if (m.phase === 'call' && lot !== undefined && !onPad && inBooth && strategy.ceiling(lot) >= lot.opening && !bot.self().moving)
        actions.push(bot.step('north'));
      if (m.phase === 'clock' && onPad && lot !== undefined && !bot.self().moving) {
        const c: ClockData | undefined = clockEvents(bot, m.round, m.lot).at(-1);
        if (c !== undefined && c.price + step(c.price) > strategy.ceiling(lot)) actions.push(bot.step('south'));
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
      const r = e.data as { round: number; lot: number; winner: string | null; price: number };
      const key = `reveal ${r.round}/${r.lot}`;
      if (r.winner === null || counted.has(key)) continue;
      counted.add(key);
      const l = ledgers.get(r.winner)!;
      l.paid += r.price;
      l.won += 1;
    }
  }
  return ledgers;
}
