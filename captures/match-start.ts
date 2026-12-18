import { capture } from '@flagstone-engine/cli';

/** Four players sign, the match starts: every seat gets the stake and the Gathering begins (R5, R6). */
export const matchStart = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  await c.waitFor(async () => ((await c.player.panel('auction:clock')) ?? '').includes('Gathering'), {
    timeoutMs: 30_000,
    message: 'the match starts with the Gathering',
  });
  await c.player.press('KeyI');
  await c.wait(1500);
  await c.shot('gathering');
});
