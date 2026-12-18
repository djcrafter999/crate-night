import { capture } from '@flagstone-engine/cli';

/**
 * Round 1: everyone steps onto their pads at the Call and the price climbs
 * until one seat is left; the crate cracks and the lot board shows the
 * result (R15 to R24). Stills: the clock board, lot board and standings
 * during a Clock, and the Reveal.
 */
export const clock = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Call'), { timeoutMs: 80_000, message: 'the first Call' });
  await c.wait(300);
  await Promise.all(bots.map((b) => b.step('north')));
  await c.player.press('KeyW');
  c.record({ fps: 6 });
  await c.waitFor(async () => (await board()).includes('In:'), { timeoutMs: 10_000, message: 'the clock runs' });
  await c.wait(2500);
  await bots[0]!.step('south');
  await c.wait(1200);
  await c.shot('clock-board');
  await bots[1]!.step('south');
  await c.wait(1500);
  await bots[2]!.step('south');
  await c.waitFor(async () => (await board()).includes('Sold to'), { timeoutMs: 10_000, message: 'the lot is knocked down' });
  await c.wait(1200);
  await c.shot('reveal');
  await c.stop('first-lot');
});
