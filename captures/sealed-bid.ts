import { capture } from '@flagstone-engine/cli';

/** The Last Lot's sealed bid (R29): the bid panel, then the Reveal with every bid. Run on a short copy: 1 round of 1 lot. */
export const sealedBid = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Sealed bids'), { timeoutMs: 120_000, message: 'the sealed bid starts' });
  c.record({ fps: 6 });
  await c.wait(600);
  for (let i = 0; i < 18; i++) await c.player.press('Equal');
  await c.player.press('KeyB');
  await c.waitFor(async () => ((await c.player.panel('auction:bid')) ?? '').includes('Your bid: 110'), { message: 'the bid is placed' });
  await bots[0]!.intent('auction:bid', { amount: 95 });
  await bots[1]!.intent('auction:bid', { amount: 140 });
  await c.wait(800);
  await c.shot('sealed-bid');
  await c.waitFor(async () => (await board()).includes('Sold to'), { timeoutMs: 30_000, message: 'the Reveal' });
  await c.wait(1500);
  await c.shot('last-reveal');
  await c.stop('sealed-bid');
});
