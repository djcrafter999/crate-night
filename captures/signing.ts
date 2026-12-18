import { capture } from '@flagstone-engine/cli';

/** Four players sign at the hall's table and the countdown starts (R1, R2). */
export const signing = capture(async (c) => {
  const names = ['ann', 'bram', 'cole'];
  const bots = await Promise.all(names.map((n) => c.bot(n)));
  c.record({ fps: 8 });
  await Promise.all(bots.map((b, i) => b.moveTo(18 + i, 27)));
  await c.player.walkTo(22, 27);
  await c.waitFor(async () => ((await c.player.panel('auction:table')) ?? '').includes('Match starts in'), {
    message: 'the table shows the countdown',
  });
  await c.wait(2000);
  await c.shot('signing');
  await c.stop('signing');
});
