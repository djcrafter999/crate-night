import { capture } from '@flagstone-engine/cli';

/** At the first Sell break the player walks to the pawn counter and the pawnbroker's shop opens (R25). */
export const pawnbroker = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Sell break'), { timeoutMs: 120_000, message: 'the first Sell break' });
  await c.admin('inventory:give capture crate-night:bronze_bell 1');
  await c.admin('inventory:give capture crate-night:saffron_tin 1');
  await c.admin('inventory:give capture crate-night:mouldy_dates 2');
  c.record({ fps: 6 });
  await c.player.walkTo(30, 16, { timeoutMs: 20_000 });
  await c.player.walkTo(39, 18, { timeoutMs: 20_000 });
  await c.waitFor(async () => ((await c.player.panel('shops:window')) ?? '').includes('Sell'), { message: 'the pawn shop opens' });
  await c.wait(1000);
  await c.shot('pawn-counter');
  await c.stop('pawn-counter');
});
