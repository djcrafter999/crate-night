import type { ChatApi } from '@flagstone-engine/chat/shared';
import { Bag, type InventoryApi } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type MapInstance, Name, PlayerControlled } from '@flagstone-engine/sim';
import type { Lot } from './lots.ts';
import type { Regular } from './shared.ts';
import { type auctionModule, ClosingEvent, type MatchView, type Phase, PhaseEvent, type TwistEffect } from './shared.ts';

type Ctx = ServerContext<typeof auctionModule>;

/** One seat at the table. */
export interface Seat {
  /** The seat's entity now: a player's character changes entity if it logs back in after a disconnect (R30). */
  entity: EntityId;
  /** The player's character (`char:<id>`), or null for a regular's seat. */
  readonly character: string | null;
  /** The seat's coin when its player left the world (R30) or the match (R31): what it shows while they are away. */
  awayCoin?: number;
  /** R31: the player left the match with the leave command: the seat stays in the standings, out of every lot, with no record. */
  left?: boolean;
  readonly name: string;
  /** Booth 1 to 8 (R14). */
  readonly booth: number;
  lotsWon: number;
  /** R38: the seat's best profit on a lot it won, or undefined before its first. */
  bestLot?: number;
  /** R34, R38: the sets this seat sold to the collector, by content ID. */
  setsSold: string[];
  /** A house regular's seat (R32): its content and its figure, which stands on the pad (`pad`) or the back tile. */
  readonly regular?: { readonly id: string; readonly def: Regular };
  /** A regular's seat only: whether its figure is on the pad (in the lot). */
  pad?: boolean;
  /** A regular's seat only: its figure, what the pad glow attaches to. */
  body?: EntityId;
}

/** What the rest of the module plugs into the phase runner (lots, booths, clock, reveal, counters). */
export interface MatchParts {
  /** Runs every tick of the match, after the phase logic. */
  tick?(m: Match): void;
  /** A seat or onlooker arrived in the match's hall copy (at the start, or back after a disconnect): send it the state. */
  arrived?(m: Match, entity: EntityId): void;
  /** A phase was entered (after the event went out). */
  entered?(m: Match, phase: Phase): void;
  /** The Call ended: true when the clock runs (someone is in), false to go straight to the Reveal. */
  callEnded?(m: Match): boolean;
  /** One tick of the Clock: true once the lot is knocked down. */
  clockTick?(m: Match): boolean;
  /** The sealed bid's time is up: set `m.result` (R29). */
  sealedEnded?(m: Match): void;
  /** Whether this match ends with the Last Lot (R28): its part has a Quiet Crate. */
  hasLastLot?(): boolean;
  /** Closing: the match's results are final. */
  closed?(m: Match, winners: readonly Seat[]): void;
  /** The match is over and the hall is free. */
  ended?(m: Match): void;
}

/**
 * A match in the hall (R5 to R7): the stake, then the phases of R6 counted
 * in ticks: Gathering; rounds of Preview and lots of Call, Clock and
 * Reveal; Sell breaks between rounds; the Last Lot; Last Call; Closing.
 */
export class Match {
  /** The key of its hall copy (`match-<n>`) and the quay table it was signed at. */
  readonly key: string;
  readonly table: string;
  readonly seats: Seat[];
  readonly startedAt: number;
  phase: Phase = 'gathering';
  round = 0;
  lot = 0;
  phaseAt = 0;
  endsAt: number | null = null;
  over = false;
  /** This round's lots (drawn at its Preview). */
  lots: Lot[] = [];
  /** How the current lot ended: its winner (null: passed in) and the price, once decided. */
  result: { winner: Seat | null; price: number } | null = null;
  /** Seats still in the lot while the clock runs. */
  inLot: EntityId[] = [];
  readonly instance: MapInstance;
  private readonly ctx: Ctx;
  private readonly parts: readonly MatchParts[];

  /** Whether the Gathering has begun: the seats have arrived in the hall copy. */
  private begun = false;

  /**
   * Seats the players (wherever they stand now: the quay) at the table of a
   * hall copy. The match begins with `begin()` once they are in the copy.
   */
  constructor(
    ctx: Ctx,
    instance: MapInstance,
    players: readonly EntityId[],
    parts: readonly MatchParts[],
    where: { key: string; table: string; regulars?: ReadonlyMap<EntityId, { id: string; def: Regular }> },
  ) {
    this.ctx = ctx;
    this.instance = instance;
    this.parts = parts;
    this.key = where.key;
    this.table = where.table;
    const inventory = ctx.use('inventory');
    this.startedAt = ctx.world.tick;
    this.seats = players.map((entity, i) => ({
      entity,
      name: ctx.world.instanceOf(entity)?.entities.get(entity, Name)?.name ?? `#${entity}`,
      character: ctx.world.instanceOf(entity)?.entities.get(entity, PlayerControlled)?.characterId ?? null,
      booth: i + 1,
      lotsWon: 0,
      setsSold: [],
      ...(where.regulars?.has(entity) === true ? { regular: where.regulars.get(entity)!, pad: false } : {}),
    }));
    // R5: exactly the stake and an empty bag, whatever they had before.
    for (const s of this.seats) {
      const at = ctx.world.instanceOf(s.entity);
      if (at !== undefined) emptyBag(inventory, at, s.entity);
      inventory.addCurrency(s.entity, ctx.config.stake - inventory.currency(s.entity));
    }
  }

  /** Starts the Gathering (R6), once the seats are in the hall copy. */
  begin(): void {
    if (this.begun) return;
    this.begun = true;
    this.enter('gathering', this.ctx.config.gatheringMs);
  }
  get started(): boolean {
    return this.begun;
  }

  /** Someone arrived in the hall copy after the match began: the phase, then each part's state. */
  welcome(entity: EntityId): void {
    if (!this.begun || this.over) return;
    this.ctx.notify(PhaseEvent, this.phaseData(), [entity]);
    for (const p of this.parts) p.arrived?.(this, entity);
  }

  /** The lot being called, bid on or revealed. */
  currentLot(): Lot | undefined {
    return this.lot === 0 ? undefined : this.lots[this.lot - 1];
  }

  private get inventory(): InventoryApi {
    return this.ctx.use('inventory');
  }

  /** Everyone in the hall: seats and onlookers. */
  audience(): EntityId[] {
    return this.instance.entities.with(PlayerControlled);
  }
  /** The human seats that are in the hall now: who the match's own lines and sounds go to. */
  present(): EntityId[] {
    return this.seats.map((s) => s.entity).filter((e) => this.instance.entities.has(e, PlayerControlled));
  }
  /** The seat of a player in the match (not one who has left it, R31). */
  seatOf(entity: EntityId): Seat | undefined {
    return this.seats.find((s) => s.entity === entity && s.left !== true);
  }
  coin(seat: Seat): number {
    // R30, R31: a seat whose player is away or has left keeps the coin it had when they went.
    if (seat.left === true || !this.instance.entities.exists(seat.entity)) return seat.awayCoin ?? 0;
    return this.inventory.currency(seat.entity);
  }
  /** Players being moved inside the hall copy by the match (booths, the door): their arrival is not a return. */
  readonly moving = new Set<EntityId>();
  /** Whether the match ended early, with nobody connected (R30): no records. */
  aborted = false;

  /** R30: no human seat connected for too long ends the match at once, without Closing or records. */
  abort(): void {
    if (this.over) return;
    this.aborted = true;
    this.end();
  }

  private enter(phase: Phase, ms: number | null): void {
    const { world } = this.ctx;
    this.phase = phase;
    this.phaseAt = world.tick;
    this.endsAt = ms === null ? null : world.tick + world.ticksFor(ms);
    const to = this.audience();
    if (to.length > 0) this.ctx.notify(PhaseEvent, this.phaseData(), to);
    for (const p of this.parts) p.entered?.(this, phase);
  }

  private phaseData() {
    const twist = this.twist === null ? null : (this.ctx.content('twist').get(this.twist)?.name ?? null);
    return { phase: this.phase, round: this.round, lot: this.lot, at: this.phaseAt, endsAt: this.endsAt, twist };
  }

  /** The round's twist (R35) by content ID, or null: drawn at the Preview of rounds 3 to 5. */
  twist: string | null = null;
  /** Twists drawn so far this match: never the same twice (R35). */
  readonly twistsDrawn: string[] = [];

  /** R35: rounds 3, 4 and 5 each draw a twist with the seeded RNG, never one the match has had. */
  private drawTwist(): void {
    this.twist = null;
    if (this.round < 3 || this.round > 5 || this.round > this.ctx.config.rounds) return;
    const left = [...this.ctx.content('twist').keys()].sort().filter((id) => !this.twistsDrawn.includes(id));
    if (left.length === 0) return;
    this.twist = left[this.ctx.world.rng.int(0, left.length - 1)]!;
    this.twistsDrawn.push(this.twist);
  }

  /** What the round's twist does (R35), or null. */
  twistEffect(): TwistEffect | null {
    return this.twist === null ? null : (this.ctx.content('twist').get(this.twist)?.effect ?? null);
  }
  /** R35, R18: what a lot knocked down at this price costs its winner: the price, plus a tenth rounded up under Customs Duty. */
  cost(price: number): number {
    return price + this.duty(price);
  }
  /** R35: the Customs Duty on a price (0 in any other round). */
  duty(price: number): number {
    return this.twistEffect() === 'customs_duty' ? dutyOn(price) : 0;
  }

  /** Runs every tick of the hall. */
  update(): void {
    if (this.over || !this.begun) return;
    this.step();
    if (!this.over) for (const p of this.parts) p.tick?.(this);
  }

  private step(): void {
    const { world, config } = this.ctx;
    if (this.phase === 'clock') {
      const tick = this.parts.find((p) => p.clockTick !== undefined)?.clockTick;
      if (tick === undefined || tick(this)) this.enter('reveal', config.revealMs);
      return;
    }
    if (this.endsAt === null || world.tick < this.endsAt) return;
    switch (this.phase) {
      case 'gathering':
      case 'sell_break':
        this.round += 1;
        this.lot = 0;
        this.drawTwist();
        this.enter('preview', config.previewMs);
        break;
      case 'preview':
        this.lot = 1;
        this.result = null;
        this.enter('call', config.callMs);
        break;
      case 'call':
        if (this.parts.some((p) => p.callEnded?.(this) === true)) this.enter('clock', null);
        else this.enter('reveal', config.revealMs);
        break;
      case 'reveal':
        if (this.lot < config.lotsPerRound) {
          this.lot += 1;
          this.result = null;
          this.enter('call', config.callMs);
        } else {
          this.lot = 0;
          if (this.round < config.rounds) this.enter('sell_break', config.sellBreakMs);
          else if (this.parts.some((p) => p.hasLastLot?.() === true)) {
            // R6, R28: after the last round, the Last Lot (counted as one round more), with no twist.
            this.round += 1;
            this.twist = null;
            this.enter('last_preview', config.lastPreviewMs);
          } else this.enter('last_call', config.lastCallMs);
        }
        break;
      case 'last_preview':
        // R29: the Quiet Crate is the one lot of the Last Lot.
        this.lot = 1;
        this.result = null;
        this.enter('sealed_bid', config.sealedBidMs);
        break;
      case 'sealed_bid':
        for (const p of this.parts) p.sealedEnded?.(this);
        this.enter('last_reveal', config.lastRevealMs);
        break;
      case 'last_reveal':
        this.lot = 0;
        this.enter('last_call', config.lastCallMs);
        break;
      case 'last_call':
        this.close();
        break;
      case 'closing':
        this.end();
        break;
    }
  }

  /** R7: most coin wins; a tie goes to more lots won; still tied, a shared win. Bags are emptied. */
  winners(): Seat[] {
    return decideWinners(this.seats.map((s) => ({ seat: s, coin: this.coin(s), lotsWon: s.lotsWon }))).map((w) => w.seat);
  }

  private close(): void {
    const winners = this.winners();
    const standings = this.seats.map((s) => ({ name: s.name, coin: this.coin(s), lots: s.lotsWon }));
    for (const s of this.seats) if (this.instance.entities.exists(s.entity)) emptyBag(this.inventory, this.instance, s.entity);
    this.enter('closing', this.ctx.config.closingMs);
    const to = this.audience();
    if (to.length > 0) this.ctx.notify(ClosingEvent, { winners: winners.map((w) => w.name), standings }, to);
    for (const p of this.parts) p.closed?.(this, winners);
  }

  private end(): void {
    this.over = true;
    for (const p of this.parts) p.ended?.(this);
  }

  view(): MatchView {
    return {
      key: this.key,
      table: this.table,
      seats: this.seats.map((s) => s.entity),
      seatViews: this.seats.map((s) => ({
        entity: s.entity,
        name: s.name,
        booth: s.booth,
        coin: this.coin(s),
        lotsWon: s.lotsWon,
      })),
      startedAt: this.startedAt,
      phase: this.phase,
      round: this.round,
      lot: this.lot,
      endsAt: this.endsAt,
      twist: this.twist,
    };
  }
}

/** R7: the most coin wins; a tie goes to more lots won; still tied, every one of them wins. */
/** R35: the Customs Duty on a price: a tenth, rounded up. */
export function dutyOn(price: number): number {
  return Math.ceil(price / 10);
}

export function decideWinners<T extends { coin: number; lotsWon: number }>(seats: readonly T[]): T[] {
  if (seats.length === 0) return [];
  const best = Math.max(...seats.map((s) => s.coin));
  const rich = seats.filter((s) => s.coin === best);
  const most = Math.max(...rich.map((s) => s.lotsWon));
  return rich.filter((s) => s.lotsWon === most);
}

/** Takes every item out of a bag (R5, R7). */
export function emptyBag(inventory: InventoryApi, instance: MapInstance, entity: EntityId): void {
  const bag = instance.entities.get(entity, Bag);
  const counts = new Map<string, number>();
  for (const stack of bag?.slots ?? []) if (stack !== null) counts.set(stack.item, (counts.get(stack.item) ?? 0) + stack.count);
  for (const [item, n] of counts) inventory.take(entity, item, n);
}

export type { ChatApi };
