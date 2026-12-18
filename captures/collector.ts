import { capture } from '@flagstone-engine/cli';

/** The collector's table in a Sell break (R34): the panel with the Captain's Cabin ready to sell, then sold. Run on a copy with short phases. */
export const collector = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Sell break'), { timeoutMs: 120_000, message: 'the first Sell break' });
  for (const item of ['ship_lantern', 'pocket_watch', 'brass_sextant', 'ship_in_bottle', 'pepper_sack', 'saffron_tin']) await c.admin(`inventory:give capture crate-night:${item}`);
  await c.admin('teleport capture 6 18');
  await c.wait(500);
  c.record({ fps: 5 });
  await c.player.walkTo(4, 18);
  await c.waitFor(async () => ((await c.player.panel('auction:collector')) ?? '').includes('Sell Set'), { message: 'the panel offers the cabin set' });
  await c.wait(1200);
  await c.shot('collector-ready');
  await c.stop('collector');
});
