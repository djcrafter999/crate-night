import { capture } from '@flagstone-engine/cli';

/** R40 (M5): after a short match the notice board's Logbook shows the night on the best-nights board. Run on a copy with a one-lot match. */
export const bestNights = capture(async (c) => {
  await c.admin('logbook-set capture {"matches":6,"wins":2,"bestNight":431,"bestLot":88,"notes":[1,2,3],"sets":{"crate-night:set_cabin":1},"title":"Regular"}');
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  await c.waitFor(async () => ((await c.player.panel('auction:standings')) ?? '').includes('capture'), { timeoutMs: 120_000, message: 'the match starts' });
  // Back on the quay after Closing, the board.
  await c.waitFor(async () => ((await c.player.panel('auction:table')) ?? '').includes('Table A'), { timeoutMs: 240_000, message: 'back on the quay' });
  await c.wait(1500);
  await c.admin('teleport capture 20 6 0 crate-night:quay');
  await c.wait(1500);
  await c.player.click(20, 4);
  await c.waitFor(async () => ((await c.player.panel('logbook:panel')) ?? '').includes('(match 1)'), { message: 'the board shows the night' });
  await c.wait(800);
  await c.shot('best-nights');
});
