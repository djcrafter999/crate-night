import { capture } from '@flagstone-engine/cli';

/**
 * A jackpot Reveal (R22, R23): the Quiet Crate cracks on the lot stand with
 * the gold sparkle, and the lot board shows contents, value, price and
 * profit. Run on a short copy (1 round of 1 lot) whose Quiet Crate holds two gold bars.
 */
export const jackpot = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Quiet Crate'), { timeoutMs: 120_000, message: 'the Last Lot' });
  await c.waitFor(async () => (await board()).includes('Sealed bids'), { timeoutMs: 60_000, message: 'the sealed bid' });
  for (let i = 0; i < 54; i++) await c.player.press('Equal');
  await c.player.press('KeyB');
  await c.waitFor(async () => ((await c.player.panel('auction:bid')) ?? '').includes('Your bid: 290'), { message: 'the bid of 290' });
  await bots[0]!.intent('auction:bid', { amount: 120 });
  c.record({ fps: 12 });
  await c.waitFor(async () => (await board()).includes('Sold to'), { timeoutMs: 30_000, message: 'the Reveal' });
  await c.wait(350);
  await c.shot('jackpot');
  await c.wait(2500);
  await c.stop('jackpot');
});
