import { capture } from '@flagstone-engine/cli';

/** A round twist (R35): Vole names it at the round 3 Preview and the clock board shows it. Run on a copy with short phases. */
export const twist = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Twist:'), { timeoutMs: 120_000, message: 'a round with a twist' });
  await c.wait(1500);
  await c.shot('twist');
});
