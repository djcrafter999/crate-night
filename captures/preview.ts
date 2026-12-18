import { capture } from '@flagstone-engine/cli';

/** The Preview: four crates on the plinths with their stencils, and a hint card (R8 to R12). */
export const preview = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  await c.waitFor(async () => ((await c.player.panel('auction:clock')) ?? '').includes('Preview'), {
    timeoutMs: 60_000,
    message: 'the first Preview starts',
  });
  await c.player.walkTo(18, 20);
  await c.player.click(18, 18);
  await c.waitFor(async () => ((await c.player.panel('auction:hint')) ?? '').includes('Weight'), { message: 'the hint card opens' });
  await c.wait(800);
  await c.shot('preview');
});
