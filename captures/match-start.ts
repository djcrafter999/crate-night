import { capture } from '@flagstone-engine/cli';

/** Four players sign, the match starts: every seat gets the stake and the Gathering begins (R5, R6). */
export const matchStart = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  await Promise.all(bots.map((b, i) => b.moveTo(18 + i, 27)));
  await c.player.walkTo(22, 27);
  await c.waitFor(async () => ((await c.player.panel('auction:clock')) ?? '').includes('Gathering'), {
    timeoutMs: 30_000,
    message: 'the match starts with the Gathering',
  });
  await c.player.press('KeyI');
  await c.wait(1500);
  await c.shot('gathering');
});
