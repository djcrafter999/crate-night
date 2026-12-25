import type { ChatApi } from '@flagstone-engine/chat/shared';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { Blocker, type MapInstance, Name, Position, Sprite, Unsaved } from '@flagstone-engine/sim';
import type { Booth } from './booths.ts';
import { stepFrom } from './clock.ts';
import type { Hints } from './lots.ts';
import type { Match, MatchParts, Seat } from './match.ts';
import { ceilingOf, enters } from './regulars.ts';
import { type auctionModule, FigureTag, type Regular } from './shared.ts';

type Ctx = ServerContext<typeof auctionModule>;

/** A regular's seat entity in a hall copy: a purse (bag and coin) with a name, and no body; its figure is drawn apart. */
export function createPurse(ctx: Ctx, hall: MapInstance, def: Regular): EntityId {
  const id = hall.entities.create();
  hall.entities.set(id, Unsaved, {});
  hall.entities.set(id, Name, { name: def.name });
  hall.entities.set(id, Bag, { slots: Array.from({ length: ctx.use('inventory').config.bagSlots }, () => null), currency: 0 });
  return id;
}

/**
 * The house regulars at a table (R32). Each decides from a lot's public
 * hints alone (`decide` never sees contents): its ceiling from the guide by
 * its strategy; in the lot if the ceiling reaches the opening price (the
 * Miser always); out before the next price would pass the ceiling; in the
 * Last Lot a sealed bid of its ceiling, capped by its coin. At each Sell
 * break and Last Call it sells everything at full value. Its figure stands
 * on its pad while it is in a lot and on the back tile otherwise.
 */
export function regularsPart(
  ctx: Ctx,
  hall: MapInstance,
  chat: ChatApi,
  options: {
    boothOf(seat: Seat): Booth | undefined;
    guide(hints: Hints): number;
    /** The clock's price while it runs. */
    price(): number | null;
    bid(m: Match, seat: EntityId, amount: number): void;
  },
): MatchParts {
  const { world, config } = ctx;
  const inventory = ctx.use('inventory');
  const lines = ctx.content('lines');
  /** Each regular seat's figure entity, and its ceiling for the lot being sold. */
  const figures = new Map<EntityId, EntityId>();
  const ceilings = new Map<EntityId, number>();

  const regulars = (m: Match): Seat[] => m.seats.filter((s) => s.regular !== undefined);
  /** One of a regular's lines for a cue, drawn with the seeded RNG, to the match's seats. */
  const say = (m: Match, seat: Seat, cue: string): void => {
    const pool = lines.get(seat.regular!.def.lines)?.lines.filter((l) => l.cue === cue) ?? [];
    if (pool.length > 0) chat.system(pool[world.rng.int(0, pool.length - 1)]!.text, m.present());
  };
  /** Puts a regular's figure on its pad or back tile: spawned the first time, then moved in one step by setting its Position (engine-notes.md). */
  const show = (seat: Seat, onPad: boolean): void => {
    const booth = options.boothOf(seat);
    const def = seat.regular?.def;
    if (booth === undefined || def === undefined) return;
    const at = onPad ? booth.pad : booth.back;
    seat.pad = onPad;
    const position = { x: at.x, y: at.y, floor: at.floor, facing: 'north' } as const;
    const placed = figures.get(seat.entity);
    if (placed !== undefined && hall.entities.exists(placed)) {
      hall.entities.set(placed, Position, position);
      return;
    }
    const id = hall.entities.create();
    hall.entities.set(id, Unsaved, {});
    hall.entities.set(id, Position, position);
    hall.entities.set(id, Sprite, { spriteId: def.sprite, animation: def.animation });
    hall.entities.set(id, Blocker, { movement: true, sight: false });
    hall.entities.set(id, Name, { name: def.name });
    hall.entities.set(id, FigureTag, { figure: seat.regular!.id, lines: def.lines });
    figures.set(seat.entity, id);
    seat.body = id;
  };
  /** A regular's decision on a lot from its public hints: its ceiling and whether it enters. */
  const decide = (seat: Seat, hints: Hints): { ceiling: number; enter: boolean } => {
    const strategy = seat.regular!.def.strategy;
    const ceiling = ceilingOf(strategy, options.guide(hints), hints, world.rng);
    return { ceiling, enter: enters(strategy, ceiling, hints.opening) };
  };
  /** R32: everything a regular holds goes to the pawnbroker at full value. */
  const sellAll = (seat: Seat): void => {
    const bag = hall.entities.get(seat.entity, Bag);
    let coin = 0;
    for (const stack of bag?.slots ?? []) {
      if (stack === null) continue;
      coin += (inventory.item(stack.item)?.value ?? 0) * stack.count;
      inventory.take(seat.entity, stack.item, stack.count);
    }
    if (coin > 0) inventory.addCurrency(seat.entity, coin);
  };

  return {
    entered(m, phase) {
      const lot = m.currentLot();
      for (const seat of regulars(m)) {
        switch (phase) {
          case 'gathering':
            show(seat, false);
            say(m, seat, 'seated');
            break;
          case 'call':
            if (lot === undefined) break;
            {
              const d = decide(seat, lot.hints);
              ceilings.set(seat.entity, d.ceiling);
              show(seat, d.enter && m.coin(seat) >= lot.hints.opening);
            }
            break;
          case 'reveal':
          case 'last_reveal':
            if (m.result?.winner === seat) say(m, seat, 'won');
            if (seat.pad === true) show(seat, false);
            break;
          case 'sealed_bid':
            if (lot !== undefined) {
              const d = decide(seat, lot.hints);
              const amount = Math.min(Math.max(d.ceiling, d.enter ? lot.hints.opening : 0), m.coin(seat));
              if (d.enter && amount >= lot.hints.opening) options.bid(m, seat.entity, amount);
            }
            break;
          case 'sell_break':
          case 'last_call':
            sellAll(seat);
            break;
        }
      }
    },
    tick(m) {
      if (m.phase !== 'clock' || m.result !== null) return;
      const price = options.price();
      if (price === null) return;
      // Out before the price passes the ceiling: step back once the next price would be above it.
      const next = price + stepFrom(config, price);
      for (const seat of regulars(m)) {
        if (seat.pad !== true || !m.inLot.includes(seat.entity)) continue;
        if (next > (ceilings.get(seat.entity) ?? 0)) {
          show(seat, false);
          say(m, seat, 'stepped_back');
        }
      }
    },
    ended(m) {
      for (const seat of regulars(m)) {
        const f = figures.get(seat.entity);
        if (f !== undefined && hall.entities.exists(f)) hall.entities.destroy(f);
      }
      figures.clear();
    },
  };
}
