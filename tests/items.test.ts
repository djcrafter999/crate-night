import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';

/** docs/content.md, Items (M1 and M2 rows): weight in kg, smell, value, stackable. */
const TABLE: [string, number, string, number, boolean][] = [
  ['wool_bale', 8, 'none', 12, true],
  ['tarred_rope', 6, 'tar', 8, true],
  ['pine_planks', 10, 'tar', 6, true],
  ['fox_fur', 3, 'none', 45, false],
  ['ship_lantern', 2, 'tar', 30, false],
  ['ivory_comb', 1, 'none', 70, false],
  ['anchor_chain', 15, 'tar', 5, false],
  ['stuffed_parrot', 2, 'none', 15, false],
  ['pepper_sack', 5, 'spice', 15, true],
  ['cinnamon_bundle', 2, 'spice', 20, true],
  ['star_anise_jar', 1, 'spice', 25, false],
  ['saffron_tin', 1, 'spice', 60, false],
  ['coffee_pot', 3, 'none', 35, false],
  ['silk_carpet', 9, 'spice', 90, false],
  ['mouldy_dates', 4, 'rot', 0, true],
  ['iron_ingot', 10, 'none', 10, true],
  ['ballast_bricks', 12, 'none', 1, true],
  ['cannonball', 8, 'none', 4, true],
  ['bronze_bell', 14, 'none', 80, false],
  ['pocket_watch', 1, 'none', 55, false],
  ['gold_bar', 12, 'none', 220, false],
  ['perfume_flask', 1, 'perfume', 40, true],
  ['silk_bolt', 3, 'perfume', 35, false],
  ['porcelain_plate', 1, 'none', 25, true],
  ['crystal_decanter', 2, 'perfume', 50, false],
  ['opera_glasses', 1, 'none', 45, false],
  ['broken_glass', 4, 'perfume', 0, true],
  ['silver_cutlery', 2, 'none', 40, false],
  ['salt_cod', 4, 'fish', 6, true],
  ['oyster_barrel', 8, 'fish', 18, false],
  ['driftwood', 5, 'none', 1, true],
  ['old_boot', 1, 'fish', 0, false],
  ['ship_in_bottle', 2, 'none', 40, false],
  ['brass_sextant', 3, 'none', 75, false],
  ['pearl_pouch', 1, 'fish', 150, false],
  ['spoiled_catch', 6, 'rot', 0, false],
  ['rum_cask', 9, 'tar', 65, false],
  ['customs_seal', 1, 'none', 0, false],
  ['marigold_figurehead', 20, 'tar', 160, false],
  ['marigold_ledger', 3, 'tar', 400, false],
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
