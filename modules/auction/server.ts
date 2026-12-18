import type {} from '@flagstone-engine/chat/shared';
import { defineServer } from '@flagstone-engine/server';
import { figures } from './figures.ts';
import { type AuctionApi, auctionModule } from './shared.ts';

/** The auction module's server part: matches, lots, the clock, selling (README.md). */
export const auction = defineServer(auctionModule, (ctx): AuctionApi => {
  const chat = ctx.use('chat');
  figures(ctx, chat);
  return { config: ctx.config };
});
