import { chat } from '@flagstone-engine/chat';
import { inventory } from '@flagstone-engine/inventory';
import { defineGame } from '@flagstone-engine/schema';
import { shops } from '@flagstone-engine/shops';
import { auction } from '#auction';

export default defineGame({
  id: 'crate-night',
  name: 'Crate Night',
  version: '0.1.0',
  tileSize: 32,
  allowDiagonal: false,
  // The whole hall (44 x 32) is in view from anywhere in it: standings, pads and the stage are public (R24).
  viewRadius: 44,
  startMap: 'crate-night:hall',
  startPosition: { x: 21, y: 24 },
  player: { sprite: 'crate-night:character', speedMs: 200 },
  // Listed one by one (docs/engine-notes.md, Modules): no kit-rpg preset.
  modules: [
    [inventory, { bagSlots: 30, currency: { name: 'coin', sprite: 'crate-night:items' }, groundSprite: 'crate-night:items' }],
    // Opened by the auction module from the pawn tiles, without a keeper, so `range` does not matter.
    [shops, { buyBackSlots: 6 }],
    [chat, {}],
    [auction, {}],
  ],
});
