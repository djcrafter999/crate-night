import { type MapInstance, Position as PositionDef } from '@flagstone-engine/sim';
import type { Match, MatchParts, Seat } from './match.ts';
import { cellsTagged } from './tiles.ts';

/** One booth (R14): its pad, its back tile, and the floor tile where its seat comes out, near enough to the plinths that they are in view and clear of the chat and the lot board. */
export interface Booth {
  readonly n: number;
  readonly pad: { x: number; y: number; floor: number };
  readonly back: { x: number; y: number; floor: number };
  readonly exit: { x: number; y: number; floor: number };
}

/** The hall's booths, numbered 1 to 8 west to east from its `pad` tiles; the back is the `booth_back` tile behind each pad. */
export function boothsOf(hall: MapInstance): Booth[] {
  const backs = cellsTagged(hall, 'booth_back');
  return cellsTagged(hall, 'pad').map((pad, i) => {
    const back = backs.find((b) => b.x === pad.x && b.floor === pad.floor) ?? { ...pad, y: pad.y + 1 };
    return { n: i + 1, pad, back, exit: { ...back, y: back.y + 6 } };
  });
}

/**
 * R14: when a Preview ends (the Last Lot's too) every seat is moved to the back tile of its own
 * booth; when a Sell break, the Last Lot or Last Call starts, to the floor outside it.
 */
export function boothsPart(hall: MapInstance): MatchParts & { booths: Booth[]; boothOf(seat: Seat): Booth | undefined; onPad(m: Match, seat: Seat): boolean } {
  const booths = boothsOf(hall);
  const boothOf = (seat: Seat) => booths[seat.booth - 1];
  const move = (m: Match, where: 'back' | 'exit'): void => {
    for (const seat of m.seats) {
      if (seat.regular !== undefined) continue; // a regular's figure stays in its booth (regulars-part.ts)
      const b = boothOf(seat);
      if (b !== undefined && hall.entities.exists(seat.entity)) {
        m.moving.add(seat.entity);
        hall.requestTransfer(seat.entity, { map: hall.mapId, ...b[where] });
      }
    }
  };
  return {
    booths,
    boothOf,
    onPad(m, seat) {
      if (seat.regular !== undefined) return seat.pad === true;
      const b = boothOf(seat);
      const p = hall.entities.get(seat.entity, PositionDef);
      return b !== undefined && p !== undefined && p.x === b.pad.x && p.y === b.pad.y && p.floor === b.pad.floor;
    },
    entered(m, phase) {
      if ((phase === 'call' && m.lot === 1) || phase === 'sealed_bid') move(m, 'back');
      if (phase === 'sell_break' || phase === 'last_preview' || phase === 'last_call') move(m, 'exit');
    },
  };
}

