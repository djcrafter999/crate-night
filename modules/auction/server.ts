import { defineServer } from '@flagstone-engine/server';
import { type AuctionApi, auctionModule } from './shared.ts';

/** The auction module's server part: matches, lots, the clock, selling (README.md). */
export const auction = defineServer(auctionModule, (ctx): AuctionApi => {
  return { config: ctx.config };
});
