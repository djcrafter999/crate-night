import { capture } from '@flagstone-engine/cli';

/** R39 (M5): a player's earned titles in the Logbook, and the chosen one beside their name in the standings. */
export const titles = capture(async (c) => {
  await c.admin('logbook-set capture {"matches":7,"wins":10,"bestNight":512,"bestLot":214,"title":"Sharp Eye"}');
  await c.player.press('KeyL');
  await c.waitFor(async () => ((await c.player.panel('logbook:panel')) ?? '').includes('Sharp Eye (shown)'), { message: 'the Logbook lists the titles' });
  await c.wait(800);
  await c.shot('titles-logbook');
  await c.player.press('KeyL');
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  await c.waitFor(async () => ((await c.player.panel('auction:standings')) ?? '').includes('(Sharp Eye)'), { timeoutMs: 120_000, message: 'the standings show the title' });
  await c.wait(1500);
  await c.shot('titles-standings');
});
