import { capture } from '@flagstone-engine/cli';

/** The Preview: four crates on the plinths with their stencils, and a hint card (R8 to R12). */
export const preview = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  await Promise.all(bots.map((b, i) => b.moveTo(18 + i, 27)));
  await c.player.walkTo(22, 27);
  await c.waitFor(async () => ((await c.player.panel('auction:phase')) ?? '').includes('Preview'), {
    timeoutMs: 60_000,
    message: 'the first Preview starts',
  });
  await c.player.walkTo(18, 20);
  await c.player.click(18, 18);
  await c.waitFor(async () => ((await c.player.panel('auction:hint')) ?? '').includes('Weight'), { message: 'the hint card opens' });
  await c.wait(800);
  await c.shot('preview');
});
