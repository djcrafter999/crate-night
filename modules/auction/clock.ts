import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type MapInstance, Name, Position, Sprite, Unsaved } from '@flagstone-engine/sim';
import type { Effects } from './fx.ts';
import type { Match, MatchParts, Seat } from './match.ts';
import { type AuctionConfig, type auctionModule, ClockEvent, CrateTag } from './shared.ts';

type Ctx = ServerContext<typeof auctionModule>;

/** R35: the clock's step interval in a Fast Clock round (content.md, Round twists). */
export const FAST_STEP_MS = 350;

/** R16: the step from a price, by the first `clockSteps` entry whose `below` is above it. */
export function stepFrom(config: AuctionConfig, price: number): number {
  return config.clockSteps.find((s) => s.below === undefined || price < s.below)?.step ?? 1;
}

/**
 * The clock auction of one lot (R15 to R20). The Call ends with the seats
 * on their pads in the lot. The clock starts at the opening price and steps
 * every `stepMs`. A seat off its pad is out for good. A seat short of coin
 * for the next price is out before it shows. One seat left wins at the
 * price showing; seats that all leave on the same step are drawn among.
 */
export function clockPart(
  ctx: Ctx,
  hall: MapInstance,
  onPad: (m: Match, seat: Seat) => boolean,
  fx?: Effects,
): MatchParts & { state(): { price: number; in: EntityId[] } | null; stageCrate(): EntityId | null } {
  const { world, config } = ctx;
  const sizes = ctx.content('crate_size');
  const stand = ctx.placed('stage_crate').find((p) => p.mapId === hall.mapId)?.entity;
  let price = 0;
  let inLot: Seat[] = [];
  let out: Seat[] = [];
  let nextAt: number | null = null;
  let crate: EntityId | null = null;

  const GLOW = 'crate-night:p_pad_glow';
  /** Seats glowing on their pads: the ones in the lot while the clock runs (content.md, Particles). */
  const glowing = new Set<EntityId>();
  const glow = (m: Match): void => {
    const want = new Set(m.result === null ? inLot.map((s) => s.body ?? s.entity) : []);
    for (const e of [...glowing]) if (!want.has(e)) {
      glowing.delete(e);
      if (hall.entities.exists(e)) fx?.detach(e, GLOW);
    }
    for (const e of want) if (!glowing.has(e)) {
      glowing.add(e);
      fx?.attach(e, GLOW);
    }
  };
  const send = (m: Match, only?: readonly EntityId[]): void => {
    if (only === undefined) glow(m);
    m.inLot = inLot.map((s) => s.entity);
    const to = only ?? m.audience();
    if (to.length === 0) return;
    ctx.notify(
      ClockEvent,
      {
        round: m.round,
        lot: m.lot,
        price,
        in: inLot.map((s) => s.name),
        out: out.map((s) => s.name),
        nextAt,
        result: m.result === null ? null : m.result.winner === null ? 'passed' : 'sold',
        winner: m.result?.winner?.name ?? null,
      },
      to,
    );
  };
  const decide = (m: Match, winner: Seat | null): void => {
    m.result = { winner, price };
    nextAt = null;
    send(m);
  };
  /** Takes seats out of the lot; returns true once the lot is decided. */
  const takeOut = (m: Match, leaving: Seat[]): boolean => {
    if (leaving.length === 0) return false;
    // A seat stepping off its pad: the board creaks (out of coin is silent).
    for (const s of leaving) if (!onPad(m, s)) fx?.play('crate-night:snd_step_out', s.entity, m.present());
    inLot = inLot.filter((s) => !leaving.includes(s));
    out = [...out, ...leaving];
    if (inLot.length === 1) {
      decide(m, inLot[0]!);
      return true;
    }
    if (inLot.length === 0) {
      // R19: everyone left on the same step: one of them, drawn with the seeded RNG.
      decide(m, leaving[world.rng.int(0, leaving.length - 1)]!);
      return true;
    }
    send(m);
    return false;
  };
  /** R16, R35: ticks between clock steps; a Fast Clock round steps every 350 ms. */
  const stepTicks = (m: Match): number => world.ticksFor(m.twistEffect() === 'fast_clock' ? FAST_STEP_MS : config.stepMs);
  const removeCrate = (): void => {
    if (crate !== null && hall.entities.exists(crate)) hall.entities.destroy(crate);
    crate = null;
  };

  return {
    stageCrate: () => crate,
    arrived(m, entity) {
      if (m.phase === 'clock' || ((m.phase === 'reveal' || m.phase === 'call') && m.result !== null)) send(m, [entity]);
    },
    state: () => (nextAt === null && inLot.length === 0 ? null : { price, in: inLot.map((s) => s.entity) }),
    entered(m, phase) {
      if (phase === 'call' || phase === 'sealed_bid') {
        // The lot's crate goes onto the lot stand for its Call, Clock and Reveal (and the Last Lot's bidding and Reveal).
        removeCrate();
        const lot = m.currentLot();
        const size = lot === undefined ? undefined : sizes.get(lot.hints.sizeId);
        if (lot !== undefined && size !== undefined && stand !== undefined) {
          crate = hall.entities.create();
          hall.entities.set(crate, Unsaved, {});
          hall.entities.set(crate, Position, { x: stand.x, y: stand.y, floor: stand.floor, facing: 'south' });
          hall.entities.set(crate, Sprite, { spriteId: size.sprite, animation: 'idle' });
          hall.entities.set(crate, Name, { name: lot.hints.round > config.rounds ? 'The Quiet Crate' : `Lot ${lot.hints.lot}: ${lot.hints.stencil}` });
          hall.entities.set(crate, CrateTag, { ...lot.hints, where: 'stage' });
        }
        price = lot?.hints.opening ?? 0;
        if (phase === 'call') fx?.play('crate-night:snd_call_bell', null, m.present());
        inLot = [];
        out = [];
        nextAt = null;
      }
      if ((phase === 'reveal' || phase === 'last_reveal') && crate !== null && hall.entities.exists(crate)) {
        const sprite = hall.entities.get(crate, Sprite);
        if (sprite !== undefined) hall.entities.set(crate, Sprite, { ...sprite, animation: 'crack' });
      }
      if (phase === 'sell_break' || phase === 'last_preview' || phase === 'last_call') removeCrate();
    },
    callEnded(m) {
      // R15: in the lot are the seats on their own pads when the Call ends, if they can pay the opening price.
      // R35: under Customs Duty a seat must also be able to pay the duty.
      inLot = m.seats.filter((s) => onPad(m, s) && m.coin(s) >= m.cost(price));
      out = m.seats.filter((s) => !inLot.includes(s));
      if (inLot.length === 0) {
        decide(m, null); // R20: passed in
        return false;
      }
      if (inLot.length === 1) {
        decide(m, inLot[0]!); // R19: a lone entrant wins at the opening price
        return false;
      }
      nextAt = world.tick + stepTicks(m);
      send(m);
      return true;
    },
    clockTick(m) {
      // R17: off the pad while the clock runs is out at once, for good.
      if (takeOut(m, inLot.filter((s) => !onPad(m, s)))) return true;
      if (nextAt === null || world.tick < nextAt) return false;
      const next = price + stepFrom(config, price);
      // R18: short of coin for the next price (and its duty, R35): out before it shows.
      const poor = inLot.filter((s) => m.coin(s) < m.cost(next));
      if (takeOut(m, poor)) return true;
      price = next;
      // A higher, quicker tick in a Fast Clock round (content.md, Sounds; R35).
      fx?.play(m.twistEffect() === 'fast_clock' ? 'crate-night:snd_tick_fast' : 'crate-night:snd_tick', null, m.present());
      nextAt = world.tick + stepTicks(m);
      send(m);
      return false;
    },
    ended(m) {
      removeCrate();
      inLot = [];
      glow(m);
    },
  };
}
