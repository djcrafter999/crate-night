import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type IntentResult, OK, reject } from '@flagstone-engine/sim';
import type { Match, MatchParts, Seat } from './match.ts';
import { type auctionModule, YourBidEvent } from './shared.ts';

type Ctx = ServerContext<typeof auctionModule>;

/**
 * The sealed bid of the Last Lot (R29): for `sealedBidMs` every seat may set
 * and change one bid, a whole number from the opening bid to its coin. Bids
 * stay in server memory: the bidder alone is told its own bid. When time is
 * up the highest bid wins and pays its own bid; equal top bids are drawn
 * with the seeded RNG; with no bids the crate is passed in.
 */
export function sealedPart(ctx: Ctx): MatchParts & { bids(): ReadonlyMap<EntityId, number>; bid(m: Match, player: EntityId, amount: number): IntentResult } {
  const { world } = ctx;
  let bids = new Map<EntityId, number>();

  /** `auction:bid` from a player in this match's hall copy. */
  const bid = (m: Match, player: EntityId, amount: number): IntentResult => {
    if (m.phase !== 'sealed_bid') return reject('not_bidding');
    const seat = m.seatOf(player);
    if (seat === undefined) return reject('not_seated');
    const opening = m.currentLot()?.hints.opening ?? 0;
    if (amount < opening) return reject('below_opening');
    if (amount > m.coin(seat)) return reject('over_coin');
    bids.set(player, amount);
    ctx.notify(YourBidEvent, { amount }, [player]);
    return OK;
  };

  return {
    bid,
    bids: () => bids,
    entered(_m, phase) {
      if (phase === 'sealed_bid') bids = new Map();
    },
    sealedEnded(m) {
      // A bid above the seat's coin by now (it cannot change during the Last Lot, but be safe) does not count.
      const valid = [...bids].map(([e, amount]) => ({ seat: m.seatOf(e), amount })).filter((b): b is { seat: Seat; amount: number } => b.seat !== undefined && b.amount <= m.coin(b.seat));
      if (valid.length === 0) {
        m.result = { winner: null, price: m.currentLot()?.hints.opening ?? 0 };
        return;
      }
      const best = Math.max(...valid.map((b) => b.amount));
      const top = valid.filter((b) => b.amount === best).sort((a, b) => a.seat.booth - b.seat.booth);
      const winner = top[top.length === 1 ? 0 : world.rng.int(0, top.length - 1)]!;
      m.result = { winner: winner.seat, price: best };
    },
    ended() {
      bids = new Map();
    },
  };
}
