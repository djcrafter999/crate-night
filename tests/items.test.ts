import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';

/** docs/content.md, Items (M1 rows): weight in kg, smell, value, stackable. */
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
];

scenario('the 21 M1 items match the content table', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  expect(TABLE).toHaveLength(21);
  for (const [name, kg, smell, value, stackable] of TABLE) {
    const item = inventory.item(`crate-night:${name}`);
    expect(item, name).toBeDefined();
    expect({ name, kg: item?.weight, value: item?.value, stackable: item?.stackable }).toEqual({ name, kg, value, stackable });
    expect(item?.tags.filter((t) => t.startsWith('smell_')), name).toEqual([`smell_${smell}`]);
    expect(item?.tags, name).toContain('cargo');
    if (stackable) expect(item?.maxStack, name).toBe(10);
  }
});
