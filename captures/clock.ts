import { capture } from '@flagstone-engine/cli';

/** The first lot: everyone steps onto their pads at the Call and the price climbs until one seat is left (R15 to R19). */
export const clock = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  await Promise.all(bots.map((b, i) => b.moveTo(18 + i, 27)));
  await c.player.walkTo(22, 27);
  const phase = async () => (await c.player.panel('auction:phase')) ?? '';
  await c.waitFor(async () => (await phase()).includes('Call'), { timeoutMs: 80_000, message: 'the first Call' });
  await c.wait(300);
  await Promise.all(bots.map((b) => b.step('north')));
  await c.player.press('KeyW');
  c.record({ fps: 6 });
  await c.waitFor(async () => (await phase()).includes('Price: 20') || (await phase()).includes('Price: 30'), { timeoutMs: 15_000, message: 'the price climbs' });
  await bots[0]!.step('south');
  await c.shot('clock');
  await c.wait(1500);
  await bots[1]!.step('south');
  await c.wait(1500);
  await bots[2]!.step('south');
  await c.waitFor(async () => (await phase()).includes('Sold to'), { timeoutMs: 10_000, message: 'the lot is knocked down' });
  await c.wait(1000);
  await c.shot('sold');
  await c.stop('clock');
});
