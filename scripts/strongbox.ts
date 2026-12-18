import type { EntityId } from '@flagstone-engine/schema';
import { defineScript } from '@flagstone-engine/sim';
import type {} from '../modules/auction/shared.ts';

/**
 * Using a locked strongbox (item `onUse`, with `consume: false`): the
 * auction module refuses outside a Sell break or Last Call (the box stays)
 * and otherwise takes it and pays a hidden roll (R36).
 */
export const useStrongbox = defineScript<{ user: EntityId }>('crate-night:use_strongbox', (ctx, { user }) => {
  ctx.use('auction').openStrongbox(user);
});
