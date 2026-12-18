import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type IntentResult, type MapInstance, OK, Position, reject } from '@flagstone-engine/sim';
import type { Lot } from './lots.ts';
import type { Match, MatchParts, Seat } from './match.ts';
import { type auctionModule, CrateTag, InspectEvent, InspectingEvent, type Phase } from './shared.ts';

type Ctx = ServerContext<typeof auctionModule>;

/** The phases in which crates stand on the dock to be inspected (R13, R28). */
export const INSPECT_PHASES: ReadonlySet<Phase> = new Set<Phase>(['preview', 'last_preview']);

interface Leaning {
  readonly seat: Seat;
  readonly crate: EntityId;
  readonly lot: Lot;
  readonly at: { x: number; y: number; floor: number };
  readonly doneAt: number;
}

/**
 * Inspect (R13): during a Preview a seat on one of the 8 tiles around a
 * crate leans in; after `inspectMs` standing still it alone learns how many
 * items are inside. One inspect per Preview; moving first cancels it without
 * using it up. Everyone in the hall is told who is leaning in, never the count.
 */
export function inspectPart(
  ctx: Ctx,
  hall: MapInstance,
  hooks: { started?(m: Match, seat: Seat, crate: EntityId): void; done?(m: Match, seat: Seat, crate: EntityId): void } = {},
): MatchParts & { lean(m: Match, player: EntityId, entity: number): IntentResult } {
  const { world, config } = ctx;
  /** Seats that used their inspect this Preview. */
  const used = new Set<EntityId>();
  const leaning = new Map<EntityId, Leaning>();

  /** `auction:inspect` from a player in this match's hall copy. */
  const lean = (m: Match, player: EntityId, entity: number): IntentResult => {
    if (!INSPECT_PHASES.has(m.phase)) return reject('not_in_preview');
    const seat = m.seatOf(player);
    if (seat === undefined) return reject('not_seated');
    const crate = entity as EntityId;
    const tag = hall.entities.get(crate, CrateTag);
    const lot = tag === undefined ? undefined : m.lots.find((l) => l.hints.round === tag.round && l.hints.lot === tag.lot);
    if (tag === undefined || tag.where !== 'plinth' || lot === undefined) return reject('not_a_crate');
    if (used.has(player)) return reject('already_inspected');
    if (leaning.has(player)) return reject('already_inspecting');
    const me = hall.entities.get(player, Position);
    const at = hall.entities.get(crate, Position);
    if (me === undefined || at === undefined || me.floor !== at.floor || Math.max(Math.abs(me.x - at.x), Math.abs(me.y - at.y)) !== 1)
      return reject('too_far');
    leaning.set(player, { seat, crate, lot, at: { x: me.x, y: me.y, floor: me.floor }, doneAt: world.tick + world.ticksFor(config.inspectMs) });
    const to = m.audience();
    if (to.length > 0) ctx.notify(InspectingEvent, { name: seat.name, crate, round: lot.hints.round, lot: lot.hints.lot }, to);
    hooks.started?.(m, seat, crate);
    return OK;
  };

  return {
    lean,
    tick(m) {
      for (const [player, l] of [...leaning]) {
        const p = hall.entities.get(player, Position);
        if (p === undefined || p.x !== l.at.x || p.y !== l.at.y || p.floor !== l.at.floor) {
          leaning.delete(player); // moved: cancelled, the inspect is not used up
          continue;
        }
        if (world.tick < l.doneAt) continue;
        leaning.delete(player);
        used.add(player);
        const items = [...l.lot.contents.values()].reduce((n, c) => n + c, 0);
        ctx.notify(InspectEvent, { round: l.lot.hints.round, lot: l.lot.hints.lot, items }, [player]);
        hooks.done?.(m, l.seat, l.crate);
      }
    },
    entered(_m, phase) {
      leaning.clear();
      if (INSPECT_PHASES.has(phase)) used.clear();
    },
    ended() {
      leaning.clear();
      used.clear();
    },
  };
}
