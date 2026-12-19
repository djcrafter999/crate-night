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
  /** Open Lid (R35): one item's name from the contents. */
  peek?: string;
}

/** A bidding and selling strategy for a test bot. */
export interface Strategy {
  readonly name: string;
  /** The most it will pay for a lot (below the opening price: it stays off its pad); `items` is its inspect's count, if any; `held` the item IDs in its bag. */
  ceiling(lot: LotHints, items?: number, held?: ReadonlySet<string>): number;
  /** Keeps set items through the Sell breaks and sells complete sets to the collector at Last Call (R34). */
  readonly holdsSets?: boolean;
  /** With holdsSets: the set items it keeps at a Sell break, given the items it holds (default: every set item). */
  keeps?(held: ReadonlySet<string>): ReadonlySet<string>;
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

/** Set item names to their set's content ID and bonus (content/set). */
export function setItems(): Map<string, { set: string; id: string; bonus: number }> {
  const items = new Map<string, string>();
  for (const f of readdirSync(`${game}/content/items`)) for (const i of JSON.parse(readFileSync(`${game}/content/items/${f}`, 'utf8')) as { id: string; name: string }[]) items.set(`crate-night:${i.id}`, i.name);
  const out = new Map<string, { set: string; id: string; bonus: number }>();
  for (const f of readdirSync(`${game}/content/set`)) {
    const s = JSON.parse(readFileSync(`${game}/content/set/${f}`, 'utf8')) as { items: string[]; bonus: number };
    for (const id of s.items) out.set(items.get(id)!, { set: `crate-night:${f.replace('.json', '')}`, id, bonus: s.bonus });
  }
  return out;
}

/**
 * The set chaser (M4): an expected-value bidder that keeps set items and
 * sells whole sets to the collector at Last Call. It works on one set at
 * a time, the one it holds most pieces of (the larger bonus on a tie):
 * once it holds two of them it keeps that set's pieces at Sell breaks
 * (it sells everything else),
 * and, once it holds two pieces, pays more for a crate from a port that
 * ships a piece it lacks: the
 * chance of at least one such piece, times the bonus, times its progress
 * ((pieces held + 1) / set size). When an Open Lid round names a set item
 * it does not hold yet, it pays up to half that set's bonus more.
 */
export const setChaser = (): Strategy => {
  const base = expectedValue(1, true, false);
  const sets = setItems();
  const odds = pieceOdds();
  const bySet = new Map<string, { bonus: number; items: string[] }>();
  for (const s of sets.values()) bySet.set(s.set, { bonus: s.bonus, items: [...(bySet.get(s.set)?.items ?? []), s.id] });
  const focus = (held: ReadonlySet<string> | undefined) =>
    [...bySet.values()].map((s) => ({ ...s, have: s.items.filter((i) => held?.has(i) === true).length })).sort((a, b) => b.have - a.have || b.bonus - a.bonus)[0]!;
  return {
    name: 'set chaser',
    sells: true,
    holdsSets: true,
    keeps: (held) => (focus(held).have >= 2 ? new Set(focus(held).items) : new Set()),
    ceiling: (l, items, held) => {
      const s = l.peek === undefined ? undefined : sets.get(l.peek);
      const lacks = s !== undefined && held?.has(s.id) !== true;
      const f = focus(held);
      const crate = odds.get(`${l.stencil}/${l.size}`);
      const none = f.items.filter((i) => held?.has(i) !== true).reduce((p, i) => p * (1 - (crate?.get(i) ?? 0)), 1);
      const premium = f.have < 2 ? 0 : Math.floor((1 - none) * f.bonus * ((f.have + 1) / f.items.length));
      return base.ceiling(l, items) + premium + (lacks ? Math.floor(s.bonus / 2) : 0);
    },
    sealed: (l, items) => base.sealed!(l, items),
  };
};

/** For each stencil and size, each item's chance to be in such a crate at least once: 1 - (1 - its manifest share) ^ rolls. */
export function pieceOdds(): Map<string, Map<string, number>> {
  const read = (dir: string) => readdirSync(`${game}/content/${dir}`).map((f) => JSON.parse(readFileSync(`${game}/content/${dir}/${f}`, 'utf8')));
  const sizes = read('crate_size') as { name: string; rolls: number }[];
  const out = new Map<string, Map<string, number>>();
  for (const o of read('origin') as { stencil: string | null; manifest: { item: string; weight: number }[] }[]) {
    const total = o.manifest.reduce((n, r) => n + r.weight, 0);
    for (const size of sizes) {
      const m = new Map<string, number>();
      for (const r of o.manifest) m.set(r.item, 1 - (1 - r.weight / total) ** size.rolls);
      out.set(`${o.stencil ?? 'no stencil'}/${size.name}`, m);
    }
  }
  return out;
}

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
  /** Coin from whole sets sold to the collector (R34). */
  sets?: number;
  /** Coin from strongboxes opened (R36). */
  boxes?: number;
  /** Sets sold, by content ID. */
  setsSold?: string[];
}

const SET_IDS = readdirSync(`${game}/content/set`).map((f) => `crate-night:${f.replace('.json', '')}`);
const SET_ITEM_IDS = new Set([...setItems().values()].map((s) => s.id));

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
  const ledgers = new Map<string, Ledger>(seats.map((s) => [s.bot.self().name!, { paid: 0, sold: 0, won: 0 }]));
  const counted = new Set<string>();
  /** What each bot learned by inspecting: "name round/lot" to the item count. */
  const counts = new Map<string, number>();
  let sellingIn = '';
  /** The hall has five pawn tiles and five collector tiles (y 16 to 20): seat i waits for seat i - 5 to finish there. */
  const visits = new Map<string, Promise<void>>();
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
      const bag = (bot.self().components['inventory:bag'] as { slots: ({ item: string; count: number } | null)[] }).slots;
      const held = new Set(bag.filter((x) => x !== null).map((x) => x!.item));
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
      if (m.phase === 'call' && lot !== undefined && !onPad && inBooth && strategy.ceiling(lot, known, held) >= lot.opening && !bot.self().moving)
        actions.push(bot.step('north'));
      if (m.phase === 'clock' && onPad && lot !== undefined && !bot.self().moving) {
        const c: ClockData | undefined = clockEvents(bot, m.round, m.lot).at(-1);
        if (c !== undefined && c.price + step(c.price) > strategy.ceiling(lot, known, held)) actions.push(bot.step('south'));
      }
      if (m.phase === 'reveal' && onPad && !bot.self().moving) actions.push(bot.step('south'));
      if ((m.phase === 'sell_break' || m.phase === 'last_call') && strategy.sells) {
        const key = `${m.phase}${m.round}/${i}`;
        if (sellingIn !== `${m.phase}${m.round}`) sellingIn = `${m.phase}${m.round}`;
        if (!counted.has(key)) {
          counted.add(key);
          const ledger = ledgers.get(bot.self().name!)!;
          const slots = () => (bot.self().components['inventory:bag'] as { slots: ({ item: string; count: number } | null)[] }).slots;
          const ahead = visits.get(`${m.phase}${m.round}/${i - 5}`);
          const visit = (async () => {
              if (ahead !== undefined) await ahead;
              // R36: open every strongbox first.
              for (let k = 0; k < 10; k++) {
                const slot = slots().findIndex((x) => x?.item === 'crate-night:locked_strongbox');
                if (slot < 0) break;
                const before = inventory.currency(id);
                await bot.intent('inventory:use', { bag: slot });
                ledger.boxes = (ledger.boxes ?? 0) + inventory.currency(id) - before;
              }
              // R34: at Last Call a set chaser sells every complete set at the collector's table.
              if (strategy.holdsSets === true && m.phase === 'last_call') {
                await bot.moveTo(4, 16 + (i % 5));
                await world.advance({ ticks: 2 });
                for (const set of SET_IDS) {
                  const before = inventory.currency(id);
                  if ((await bot.intent('auction:sell_set', { set })).ok) {
                    ledger.sets = (ledger.sets ?? 0) + inventory.currency(id) - before;
                    (ledger.setsSold ??= []).push(set);
                  }
                }
              }
              await bot.moveTo(39, 16 + (i % 5));
              await world.advance({ ticks: 2 });
              const holding = new Set(slots().filter((x) => x !== null).map((x) => x!.item));
              const keep = strategy.holdsSets === true && m.phase === 'sell_break' ? (strategy.keeps?.(holding) ?? SET_ITEM_IDS) : new Set<string>();
              for (const [slot, stack] of slots().entries()) {
                if (stack === null || keep.has(stack.item) || shops.offer('crate-night:pawnbroker', stack.item) === undefined) continue;
                const before = inventory.currency(id);
                await bot.intent('shops:sell', { slot, count: stack.count });
                ledger.sold += inventory.currency(id) - before;
              }
              // Off the tile again for the seat that waits for it.
              if (seats.length > i + 5) await bot.moveTo(36, 16 + (i % 5));
            })();
          visits.set(key, visit);
          actions.push(visit);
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
      // A regular's win (R3) is not in any bot's ledger.
      const l = ledgers.get(r.winner);
      if (l === undefined) continue;
      // R35: a Customs Duty round's winner pays the duty too.
      l.paid += r.price + (r.duty ?? 0);
      l.won += 1;
    }
  }
  return ledgers;
}
