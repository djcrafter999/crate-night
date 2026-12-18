import { capture } from '@flagstone-engine/cli';

/** The Last Lot's Preview (R28): the Quiet Crate on its stand and its hint card. Run on a short copy: 1 round of 1 lot. */
export const lastLot = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Quiet Crate'), { timeoutMs: 90_000, message: 'the Last Lot starts' });
  await Promise.all(bots.map((b, i) => b.moveTo(19 + i, 16)));
  await c.player.walkTo(22, 16);
  await c.player.walkTo(22, 19);
  await c.player.click(21, 18);
  await c.waitFor(async () => ((await c.player.panel('auction:hint')) ?? '').includes('straw'), { message: 'the hint card opens' });
  await c.wait(800);
  await c.shot('last-lot');
});
