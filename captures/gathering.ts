import { capture } from '@flagstone-engine/cli';

/**
 * A full table arrives in the hall for the Gathering (R6): every name reads
 * on its own, the 16-letter ones too (the longest) (#108). Run with `--size 1280x720`.
 */
export const gathering = capture(async (c) => {
  const names = ['Bartholomew_Reed', 'ann', 'Wilhelmina_Frost', 'Montgomery_Wells', 'Christabel_Moore', 'gus', 'Maximilian_Stone'];
  const bots = await Promise.all(names.map((n) => c.bot(n)));
  // The player takes the fifth pad, a booth near the middle of the rail.
  const pads = [8, 9, 10, 11, 13, 14, 15];
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${pads[i]} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  await c.waitFor(async () => ((await c.player.panel('auction:clock')) ?? '').includes('Gathering'), {
    timeoutMs: 40_000,
    message: 'the match gathers in its hall copy',
  });
  await c.wait(1500);
  await c.shot('gathering');
});
