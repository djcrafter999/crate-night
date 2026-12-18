import { capture } from '@flagstone-engine/cli';

/** A locked strongbox in the bag during a Sell break (R36). Run on a copy with short phases. */
export const strongbox = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Sell break'), { timeoutMs: 120_000, message: 'the first Sell break' });
  await c.admin('inventory:give capture crate-night:locked_strongbox 2');
  await c.admin('inventory:give capture crate-night:pocket_watch');
  await c.player.press('KeyI');
  await c.wait(1200);
  await c.shot('strongbox');
});
