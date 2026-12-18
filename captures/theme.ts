import { capture } from '@flagstone-engine/cli';

/**
 * M5 interface check at 1280 x 720 (run with --size 1280x720 on a copy with
 * one round of one lot): a Preview with the hint card, a Clock, a Reveal and
 * the Last Lot's bid panel, each a still.
 */
export const theme = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Preview'), { timeoutMs: 60_000, message: 'the Preview' });
  await c.player.walkTo(18, 20);
  await c.player.click(18, 18);
  await c.waitFor(async () => ((await c.player.panel('auction:hint')) ?? '').includes('Weight'), { message: 'the hint card opens' });
  await c.wait(800);
  await c.shot('theme-preview');
  await c.waitFor(async () => (await board()).includes('The Call'), { timeoutMs: 60_000, message: 'the Call' });
  await bots[0]!.step('north');
  await bots[1]!.step('north');
  await c.waitFor(async () => (await board()).includes('The clock is running'), { timeoutMs: 20_000, message: 'the Clock' });
  await c.wait(1500);
  await c.shot('theme-clock');
  await bots[1]!.step('south');
  await c.waitFor(async () => (await board()).includes('Reveal'), { timeoutMs: 30_000, message: 'the Reveal' });
  await c.wait(900);
  await c.shot('theme-reveal');
  await c.waitFor(async () => (await c.player.panel('auction:bid')) !== null, { timeoutMs: 90_000, message: 'the bid panel' });
  await c.wait(800);
  await c.shot('theme-bid');
});
