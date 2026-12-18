import { defineClient } from '@flagstone-engine/client';
import { auctionModule } from './shared.ts';

/** The auction module's browser part: the clock board, lot board and standings. */
export const auction = defineClient(auctionModule, () => ({}));
