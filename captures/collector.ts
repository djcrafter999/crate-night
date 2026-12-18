import { capture } from '@flagstone-engine/cli';

/** Madame Oyelaran at the collector's table in the hall (R34). Run on a copy with a long Gathering. */
export const collector = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  await c.waitFor(async () => ((await c.player.panel('auction:clock')) ?? '').includes('Gathering'), { timeoutMs: 40_000, message: 'the match gathers' });
  await c.admin('teleport capture 6 18');
  await c.wait(500);
  await c.player.walkTo(5, 18);
  await c.player.click(2, 18);
  await c.wait(1200);
  await c.shot('oyelaran');
});
