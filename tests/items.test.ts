import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';

/** docs/content.md, Items (M1 and M2 rows): weight in kg, smell, value, stackable. */
const TABLE: [string, number, string, number, boolean][] = [
  ['wool_bale', 8, 'none', 22, true],
  ['tarred_rope', 6, 'tar', 14, true],
  ['pine_planks', 10, 'tar', 11, true],
  ['fox_fur', 3, 'none', 81, false],
  ['ship_lantern', 2, 'tar', 54, false],
  ['ivory_comb', 1, 'none', 126, false],
  ['anchor_chain', 15, 'tar', 9, false],
  ['stuffed_parrot', 2, 'none', 27, false],
  ['pepper_sack', 5, 'spice', 27, true],
  ['cinnamon_bundle', 2, 'spice', 36, true],
  ['star_anise_jar', 1, 'spice', 45, false],
  ['saffron_tin', 1, 'spice', 108, false],
  ['coffee_pot', 3, 'none', 63, false],
  ['silk_carpet', 9, 'spice', 162, false],
  ['mouldy_dates', 4, 'rot', 0, true],
  ['iron_ingot', 10, 'none', 18, true],
  ['ballast_bricks', 12, 'none', 2, true],
  ['cannonball', 8, 'none', 7, true],
  ['bronze_bell', 14, 'none', 144, false],
  ['pocket_watch', 1, 'none', 99, false],
  ['gold_bar', 12, 'none', 396, false],
  ['perfume_flask', 1, 'perfume', 72, true],
  ['silk_bolt', 3, 'perfume', 63, false],
  ['porcelain_plate', 1, 'none', 45, true],
  ['crystal_decanter', 2, 'perfume', 90, false],
  ['opera_glasses', 1, 'none', 81, false],
  ['broken_glass', 4, 'perfume', 0, true],
  ['silver_cutlery', 2, 'none', 72, false],
  ['salt_cod', 4, 'fish', 11, true],
  ['oyster_barrel', 8, 'fish', 32, false],
  ['driftwood', 5, 'none', 2, true],
  ['old_boot', 1, 'fish', 0, false],
  ['ship_in_bottle', 2, 'none', 72, false],
  ['brass_sextant', 3, 'none', 135, false],
  ['pearl_pouch', 1, 'fish', 270, false],
  ['spoiled_catch', 6, 'rot', 0, false],
  ['rum_cask', 9, 'tar', 117, false],
  ['customs_seal', 1, 'none', 0, false],
  ['marigold_figurehead', 20, 'tar', 288, false],
  ['marigold_ledger', 3, 'tar', 720, false],
];

scenario('the 40 M1 and M2 items match the content table', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  expect(TABLE).toHaveLength(40);
  for (const [name, kg, smell, value, stackable] of TABLE) {
    const item = inventory.item(`crate-night:${name}`);
    expect(item, name).toBeDefined();
    expect({ name, kg: item?.weight, value: item?.value, stackable: item?.stackable }).toEqual({ name, kg, value, stackable });
    expect(item?.tags.filter((t) => t.startsWith('smell_')), name).toEqual([`smell_${smell}`]);
    expect(item?.tags, name).toContain('cargo');
    if (stackable) expect(item?.maxStack, name).toBe(10);
  }
});
