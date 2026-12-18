import type { ChatApi } from '@flagstone-engine/chat/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type MapInstance, PlayerControlled, Position } from '@flagstone-engine/sim';
import type { Match, MatchParts } from './match.ts';
import type { auctionModule } from './shared.ts';
import { tagsAt } from './tiles.ts';

type Ctx = ServerContext<typeof auctionModule>;
const SHOP = 'crate-night:pawnbroker';
const SELLING = new Set(['sell_break', 'last_call']);

/**
 * The pawn counter (R25, R26): during Sell breaks and Last Call a seat on
 * a `pawn` tile gets the pawnbroker's shop; stepping off or the phase
 * ending closes it. At other times the tiles do nothing and Penhallow
 * says the counter is closed.
 */
export function countersPart(
  ctx: Ctx,
  hall: MapInstance,
  chat: ChatApi,
  penhallow: (player: EntityId, cue: string) => string | undefined,
  match: () => Match | null,
): MatchParts & { selling(): boolean; update(): void; sold(sale: { shop: string; player: number; total: number }): void } {
  const shops = ctx.use('shops');
  const open = new Set<EntityId>();
  /** Players standing on a pawn tile last tick (so Penhallow speaks once per visit). */
  const onCounter = new Set<EntityId>();

  const selling = (): boolean => {
    const m = match();
    return m !== null && SELLING.has(m.phase);
  };
  const close = (player: EntityId): void => {
    if (open.delete(player)) shops.close(player);
  };
  const tell = (player: EntityId, cue: string): void => {
    const line = penhallow(player, cue);
    if (line !== undefined) chat.system(line, [player]);
  };

  return {
    selling,
    /** A sale at a shop by a player in this hall copy (server.ts listens for ItemSold). */
    sold(sale: { shop: string; player: number; total: number }): void {
      if (sale.shop === SHOP && sale.total >= 100) tell(sale.player as EntityId, 'big_sale');
    },
    update() {
      const m = match();
      for (const player of hall.entities.with(PlayerControlled)) {
        const p = hall.entities.get(player, Position);
        const here = p !== undefined && tagsAt(hall, p.x, p.y, p.floor).includes('pawn');
        const arrived = here && !onCounter.has(player);
        if (here) onCounter.add(player);
        else onCounter.delete(player);
        const seated = m?.seatOf(player) !== undefined;
        if (here && selling() && seated) {
          if (!open.has(player)) {
            const r = shops.open(player, SHOP);
            if (r.ok) {
              open.add(player);
              tell(player, 'greeting');
            }
          }
        } else {
          close(player);
          if (arrived) tell(player, 'closed');
        }
      }
      for (const player of [...open]) if (!hall.entities.exists(player)) open.delete(player);
    },
    entered(_m, phase) {
      if (!SELLING.has(phase)) for (const player of [...open]) close(player);
    },
    ended() {
      for (const player of [...open]) close(player);
    },
  };
}
