import type {} from '@flagstone-engine/chat/shared';
import type { EntityId, MapId } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import { defineSystem } from '@flagstone-engine/sim';
import { figures } from './figures.ts';
import { type AuctionApi, auctionModule, type MatchView } from './shared.ts';
import { signingTable } from './table.ts';

const HALL = 'crate-night:hall' as MapId;

/** The auction module's server part: matches, lots, the clock, selling (README.md). */
export const auction = defineServer(auctionModule, (ctx): AuctionApi => {
  const { world } = ctx;
  const chat = ctx.use('chat');
  figures(ctx, chat);

  const hall = world.instance(HALL);
  if (hall === undefined) throw new Error(`The auction module needs the map ${HALL}.`);

  let match: { seats: EntityId[]; startedAt: number } | null = null;
  const table = signingTable(ctx, hall, {
    busy: () => match !== null,
    start: (players) => {
      match = { seats: players, startedAt: world.tick };
    },
  });

  ctx.system(
    defineSystem({
      id: 'auction:hall',
      run: (instance) => {
        if (instance !== hall) return;
        table.update();
      },
    }),
  );
  ctx.onPlayerArrive((instance, entity) => {
    if (instance === hall) table.show(entity);
  });

  return {
    config: ctx.config,
    table: () => {
      const s = table.state();
      return { signed: [...s.onPad.entries()].sort((a, b) => a[0] - b[0]).map(([, id]) => id), startsAt: s.startsAt };
    },
    match: (): MatchView | null => (match === null ? null : { seats: [...match.seats], startedAt: match.startedAt }),
  };
});
