import { defineClient } from '@flagstone-engine/client';
import { auctionModule, FigureTag, TalkIntent } from './shared.ts';

/** The auction module's browser part: figures, the clock board, lot board and standings. */
export const auction = defineClient(auctionModule, (ctx) => {
  // Clicking a figure asks it for a line (a tip from Vole, a word from Penhallow).
  ctx.onEntityClick((id) => {
    const tag = ctx.entity(id)?.get(FigureTag);
    if (tag === undefined || tag.lines === null) return false;
    void ctx.send(TalkIntent, { entity: id });
    return true;
  }, 5);
  return {};
});
