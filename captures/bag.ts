import { capture } from '@flagstone-engine/cli';

/** M5: the item icons in a full bag (24 of the 42 cargo items). */
export const bag = capture(async (c) => {
  await c.admin('inventory:give capture crate-night:wool_bale');
  await c.admin('inventory:give capture crate-night:tarred_rope');
  await c.admin('inventory:give capture crate-night:pine_planks');
  await c.admin('inventory:give capture crate-night:fox_fur');
  await c.admin('inventory:give capture crate-night:ship_lantern');
  await c.admin('inventory:give capture crate-night:ivory_comb');
  await c.admin('inventory:give capture crate-night:anchor_chain');
  await c.admin('inventory:give capture crate-night:stuffed_parrot');
  await c.admin('inventory:give capture crate-night:pepper_sack');
  await c.admin('inventory:give capture crate-night:cinnamon_bundle');
  await c.admin('inventory:give capture crate-night:star_anise_jar');
  await c.admin('inventory:give capture crate-night:saffron_tin');
  await c.admin('inventory:give capture crate-night:coffee_pot');
  await c.admin('inventory:give capture crate-night:silk_carpet');
  await c.admin('inventory:give capture crate-night:mouldy_dates');
  await c.admin('inventory:give capture crate-night:iron_ingot');
  await c.admin('inventory:give capture crate-night:ballast_bricks');
  await c.admin('inventory:give capture crate-night:cannonball');
  await c.admin('inventory:give capture crate-night:bronze_bell');
  await c.admin('inventory:give capture crate-night:pocket_watch');
  await c.admin('inventory:give capture crate-night:gold_bar');
  await c.admin('inventory:give capture crate-night:perfume_flask');
  await c.admin('inventory:give capture crate-night:silk_bolt');
  await c.admin('inventory:give capture crate-night:porcelain_plate');
  await c.wait(800);
  await c.player.press('KeyI');
  await c.wait(1200);
  await c.shot('bag');
});
