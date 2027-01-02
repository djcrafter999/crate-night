import { audio } from '@flagstone-engine/audio';
import { chat } from '@flagstone-engine/chat';
import { inventory } from '@flagstone-engine/inventory';
import { particles } from '@flagstone-engine/particles';
import { defineGame } from '@flagstone-engine/schema';
import { shops } from '@flagstone-engine/shops';
import { auction } from '#auction';
import { logbook } from '#logbook';

export default defineGame({
  id: 'crate-night',
  name: 'Crate Night',
  version: '0.1.0',
  tileSize: 32,
  allowDiagonal: false,
  // The whole hall (44 x 32) is in view from anywhere in it: standings, pads and the stage are public (R24).
  viewRadius: 44,
  // The booths' rail is 15 tiles wide: with 29 across, booth 1 and booth 8 see each other wherever the window has room for it (#163).
  minTiles: { across: 29 },
  // Names and the lots' labels are as large as the text on the cards (#168); modules/auction/layout.ts keeps them apart.
  mapText: { names: 12, floating: 13 },
  // Players arrive on Gullet Quay and sign there; each match plays in its own hall copy (R1, R4).
  startMap: 'crate-night:quay',
  startPosition: { x: 20, y: 9 },
  player: { sprite: 'crate-night:character', speedMs: 200 },
  // Listed one by one (docs/engine-notes.md, Modules): no kit-rpg preset.
  modules: [
    [
      inventory,
      {
        bagSlots: 30,
        currency: { name: 'coin', sprite: 'crate-night:spr_items' },
        groundSprite: 'crate-night:spr_items',
        // R21, R27: a winner's overflow is theirs alone for as long as it lies there (decay stays at 120 s).
        ownershipMs: 600_000,
        decayMs: 120_000,
      },
    ],
    // Opened by the auction module from the pawn tiles, without a keeper, so `range` does not matter.
    [shops, { buyBackSlots: 6 }],
    [chat, {}],
    // Reveal bursts, pad glow, inspect ring and dock dust (content.md, Particles).
    [particles, {}],
    // Bell, ticks, gavel, crowd and coins (content.md, Sounds); hall music arrives in M5.
    [audio, { musicVolume: 0.4 }],
    [auction, {}],
    // Records per character: matches, wins, best night, sets, crate notes (R37 to R41).
    [logbook, {}],
  ],
});
