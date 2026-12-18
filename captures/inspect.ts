import { capture } from '@flagstone-engine/cli';

/** Inspect (R13): the player leans in to a crate, the ring fills, and only they learn the item count. */
export const inspect = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Preview'), { timeoutMs: 60_000, message: 'the first Preview starts' });
  // ann leans in to lot 3 while the player walks over to lot 2.
  await bots[0]!.moveTo(25, 19);
  const crate3 = bots[0]!.entities().find((e) => (e.components['auction:crate'] as { lot: number } | undefined)?.lot === 3);
  if (crate3 !== undefined) await bots[0]!.intent('auction:inspect', { entity: crate3.id });
  await c.player.walkTo(20, 23);
  await c.player.walkTo(19, 19);
  c.record({ fps: 8 });
  await c.player.click(18, 18);
  await c.waitFor(async () => ((await c.player.panel('auction:hint')) ?? '').includes('Weight'), { message: 'the hint card opens' });
  await c.wait(400);
  await c.player.press('KeyE');
  await c.wait(1000);
  await c.shot('inspect-leaning');
  await c.waitFor(async () => ((await c.player.panel('auction:hint')) ?? '').includes('You counted'), { message: 'the count arrives' });
  await c.wait(800);
  await c.shot('inspect-count');
  await c.stop('inspect');
});
