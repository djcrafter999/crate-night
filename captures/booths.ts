import { capture } from '@flagstone-engine/cli';

/** When the Preview ends every seat is moved into its own booth (R14). */
export const booths = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  await Promise.all(bots.map((b, i) => b.moveTo(18 + i, 27)));
  await c.player.walkTo(22, 27);
  await c.waitFor(async () => ((await c.player.panel('auction:clock')) ?? '').includes('Preview'), { timeoutMs: 60_000, message: 'Preview' });
  await c.player.walkTo(21, 20);
  await c.player.walkTo(21, 14);
  await c.waitFor(async () => ((await c.player.panel('auction:clock')) ?? '').includes('Preview: look at the crates (3 s)'), {
    timeoutMs: 40_000,
    message: 'the end of the Preview',
  });
  c.record({ fps: 8 });
  await c.waitFor(async () => ((await c.player.panel('auction:clock')) ?? '').includes('Call'), { timeoutMs: 10_000, message: 'the Call' });
  await c.wait(1500);
  await c.shot('booths');
  await c.stop('booths');
});
