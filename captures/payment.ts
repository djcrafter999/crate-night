import { capture } from '@flagstone-engine/cli';

/** The player is the only one on a pad: they win at the opening price, pay it, and the cargo is in their bag (R19, R21). */
export const payment = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  await Promise.all(bots.map((b, i) => b.moveTo(18 + i, 27)));
  await c.player.walkTo(22, 27);
  const phase = async () => (await c.player.panel('auction:phase')) ?? '';
  await c.waitFor(async () => (await phase()).includes('Call'), { timeoutMs: 80_000, message: 'the first Call' });
  await c.wait(300);
  await c.player.press('KeyW');
  await c.waitFor(async () => (await phase()).includes('Sold to capture'), { timeoutMs: 10_000, message: 'the player wins the lot' });
  await c.player.press('KeyI');
  await c.wait(1200);
  await c.shot('paid');
});
