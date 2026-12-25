import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type MapInstance, Name, PlayerControlled, Position } from '@flagstone-engine/sim';
import { type auctionModule, TableEvent } from './shared.ts';
import { cellsTagged } from './tiles.ts';

type Ctx = ServerContext<typeof auctionModule>;

/** The table's state as the module keeps it. */
export interface TableState {
  /** Pad index (0 = westmost) to the player standing on it. */
  readonly onPad: ReadonlyMap<number, EntityId>;
  /** Tick the countdown ends at, or null. */
  readonly startsAt: number | null;
  /** Every hall copy is in use: the countdown waits (R4). */
  readonly full: boolean;
  /** House regulars taking the empty seats up to `minSeats` (R3), in seating order. */
  readonly regulars: readonly string[];
}

/**
 * One signing table on the quay (R1, R2, R4): players sign by standing on
 * one of its pads (tiles tagged `sign` and the table's own tag). At
 * `minSeats` a countdown starts; with every pad taken it ends
 * `fullCountdownMs` later at most; below `minSeats` it stops. When it ends
 * and a hall copy is free, `start` gets the signed players in pad order;
 * while every copy is in use the table waits and says so.
 */
export function signingTable(
  ctx: Ctx,
  instance: MapInstance,
  options: {
    name: string;
    tag: string;
    full: () => boolean;
    /** The house regulars in seating order (R3): content ID and name. */
    regulars: readonly { id: string; name: string }[];
    start: (players: EntityId[], regulars: string[]) => void;
  },
) {
  const { config, world } = ctx;
  const pads = cellsTagged(instance, options.tag).slice(0, config.maxSeats);
  let onPad = new Map<number, EntityId>();
  let startsAt: number | null = null;
  /** Since when 2 or 3 players have been signed without a countdown (R3). */
  let shortSince: number | null = null;
  /** How many regulars hold seats in the countdown (R3). */
  let regularSeats = 0;
  let lastSent = '';
  const regularNames = (): string[] => options.regulars.slice(0, regularSeats).map((r) => r.name);

  const nameOf = (id: EntityId): string => instance.entities.get(id, Name)?.name ?? `#${id}`;
  const quayPlayers = (): EntityId[] => instance.entities.with(PlayerControlled);
  const full = (): boolean => startsAt !== null && options.full();

  const view = () => ({
    table: options.name,
    signed: [...onPad.entries()].sort((a, b) => a[0] - b[0]).map(([, id]) => nameOf(id)),
    pads: pads.length,
    startsAt,
    fillsAt: shortSince === null || regularSeats > 0 ? null : shortSince + world.ticksFor(config.regularsAfterMs),
    full: full(),
    regulars: regularNames(),
  });
  const send = (to: readonly EntityId[] | null = null): void => {
    const v = view();
    const key = JSON.stringify(v);
    if (to === null && key === lastSent) return;
    if (to === null) lastSent = key;
    const audience = to ?? quayPlayers();
    if (audience.length > 0) ctx.notify(TableEvent, v, audience);
  };

  const update = (): void => {
    const next = new Map<number, EntityId>();
    for (const id of quayPlayers()) {
      const p = instance.entities.get(id, Position);
      if (p === undefined) continue;
      const i = pads.findIndex((c) => c.x === p.x && c.y === p.y && c.floor === p.floor);
      if (i >= 0) next.set(i, id);
    }
    onPad = next;
    const n = onPad.size;
    const short = n >= 2 && n < config.minSeats && options.regulars.length > 0;
    if (n >= config.minSeats) {
      // R2 (and R3: a human who signs during a regulars' countdown takes a regular's seat).
      regularSeats = 0;
      shortSince = null;
      startsAt ??= world.tick + world.ticksFor(config.countdownMs);
      if (n >= pads.length) startsAt = Math.min(startsAt, world.tick + world.ticksFor(config.fullCountdownMs));
    } else if (short && regularSeats > 0) {
      // R3: the regulars' countdown runs on; the regulars fill whatever seats are short of minSeats.
      regularSeats = Math.min(config.minSeats - n, options.regulars.length);
    } else if (short) {
      // R3: 2 or 3 signed for regularsAfterMs without a countdown: regulars take the empty seats and the countdown starts.
      shortSince ??= world.tick;
      startsAt = null;
      if (world.tick - shortSince >= world.ticksFor(config.regularsAfterMs)) {
        regularSeats = Math.min(config.minSeats - n, options.regulars.length);
        startsAt = world.tick + world.ticksFor(config.countdownMs);
      }
    } else {
      regularSeats = 0;
      shortSince = null;
      startsAt = null;
    }
    // R4: with every hall copy in use the countdown holds at its end until one is free.
    if (startsAt !== null && world.tick >= startsAt && !options.full()) {
      const players = [...onPad.entries()].sort((a, b) => a[0] - b[0]).map(([, id]) => id);
      const regulars = options.regulars.slice(0, regularSeats).map((r) => r.id);
      startsAt = null;
      shortSince = null;
      regularSeats = 0;
      onPad = new Map();
      options.start(players, regulars);
    }
    send();
  };

  return {
    name: options.name,
    pads,
    update,
    /** Sends the table to a player who just arrived on the quay. */
    show: (player: EntityId) => send([player]),
    state: (): TableState => ({ onPad, startsAt, full: full(), regulars: regularNames() }),
  };
}
