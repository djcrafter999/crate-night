import { capture } from '@flagstone-engine/cli';

/** Two tables sign on the quay at once; the player's table starts and moves its seats into their own hall copy (R1, R2, R4). */
export const signing = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  const others = await Promise.all(['dot', 'eli', 'fen', 'gus'].map((n) => c.bot(n)));
  c.record({ fps: 6 });
  // The bots step onto their pads (placed there, so nobody blocks a path at the spawn).
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  for (const [i, b] of others.entries()) await c.admin(`teleport ${b.self().name} ${26 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  await c.waitFor(async () => ((await c.player.panel('auction:table')) ?? '').includes('Match starts in'), {
    message: 'the table shows the countdown',
  });
  await c.wait(2000);
  await c.shot('signing');
  await c.waitFor(async () => ((await c.player.panel('auction:clock')) ?? '').includes('Gathering'), { timeoutMs: 40_000, message: 'the match gathers in its hall copy' });
  await c.wait(1500);
  await c.shot('gathering');
  await c.stop('signing');
});
