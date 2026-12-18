import { kitRpg } from '@flagstone-engine/kit-rpg';
import { defineGame } from '@flagstone-engine/schema';

export default defineGame({
  id: 'crate-night',
  name: 'Crate Night',
  version: '0.1.0',
  tileSize: 32,
  startMap: 'crate-night:town',
  startPosition: { x: 6, y: 9 },
  player: { sprite: 'crate-night:character', speedMs: 200 },
  modules: [
    // Every RPG module (`npx flagstone docs modules`); override a module's config by its ID, `false` drops one.
    ...kitRpg({
      inventory: { currency: { name: 'gold', sprite: 'crate-night:items' }, groundSprite: 'crate-night:items' },
      skills: { startingSkills: ['crate-night:firebolt'] },
    }),
  ],
});
