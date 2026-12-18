import type { ServerContext } from '@flagstone-engine/server';
import type { MapInstance } from '@flagstone-engine/sim';
import type { Booth } from './booths.ts';
import type { MatchParts, Seat } from './match.ts';
import type { auctionModule } from './shared.ts';

type Ctx = ServerContext<typeof auctionModule>;

/**
 * R21: at knock-down the winner pays the price and the contents go into
 * their bag; what does not fit is put on their booth's back tile, theirs
 * alone (the ground item's only owner), until the engine's decay. (R27,
 * no drops in a hall, is guarded in server.ts.)
 */
export function paymentPart(ctx: Ctx, hall: MapInstance, boothOf: (seat: Seat) => Booth | undefined): MatchParts {
  const inventory = ctx.use('inventory');
  return {
    entered(m, phase) {
      const winner = m.result?.winner;
      const lot = m.currentLot();
      if ((phase !== 'reveal' && phase !== 'last_reveal') || winner == null || m.result === null || lot === undefined) return;
      // R35: plus the Customs Duty in that twist.
      inventory.addCurrency(winner.entity, -m.cost(m.result.price));
      winner.lotsWon += 1;
      const booth = boothOf(winner);
      for (const [item, n] of lot.contents) {
        const left = inventory.give(winner.entity, item, n);
        if (left > 0 && booth !== undefined) inventory.spawnGround(hall, booth.back, item, left, [winner.name]);
      }
    },
  };
}
