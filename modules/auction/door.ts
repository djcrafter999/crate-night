import type { MapId } from '@flagstone-engine/schema';
import { type MapInstance, PlayerControlled, Position } from '@flagstone-engine/sim';
import type { MatchParts } from './match.ts';
import { cellsTagged, tagsAt } from './tiles.ts';

/** The hall's door tiles (tileset ts_hall): closed blocks walking; open is tagged `door`. */
const CLOSED_TAG = 'door_closed';
const OPEN_TAG = 'door';

/**
 * The hall door (R6): closed through the match, open at Closing. A seat that
 * steps onto the open door goes back to the quay at once, beside the table
 * it signed at; the rest follow when Closing ends.
 */
export function doorPart(hall: MapInstance, out: { map: MapId; x: number; y: number; floor: number }): MatchParts {
  const layer = hall.map.meta.layers[0]?.id ?? 'ground';
  const cells = cellsTagged(hall, CLOSED_TAG).map((c) => ({ ...c, closed: hall.tileAt(c.x, c.y, c.floor, layer) }));
  /** The open door is the tile after the closed one in the hall tileset (tools/make-hall-tiles.py). */
  const open = (closed: number): number => closed + 1;
  let isOpen = false;

  const set = (opened: boolean): void => {
    if (opened === isOpen) return;
    isOpen = opened;
    for (const c of cells) hall.setTile(c.x, c.y, c.floor, layer, opened ? open(c.closed) : c.closed);
  };
  return {
    entered(_m, phase) {
      set(phase === 'closing');
    },
    tick(m) {
      if (!isOpen) return;
      for (const player of hall.entities.with(PlayerControlled)) {
        const p = hall.entities.get(player, Position);
        if (p !== undefined && m.seatOf(player) !== undefined && tagsAt(hall, p.x, p.y, p.floor).includes(OPEN_TAG)) hall.requestTransfer(player, out);
      }
    },
    ended() {
      set(false);
    },
  };
}
