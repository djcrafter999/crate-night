import { capture } from '@flagstone-engine/cli';

/**
 * The hall door at Closing (R6), on a copy of the game with a short match:
 * the door opens, the player walks out through it and is back on the quay.
 */
export const door = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Gathering'), { timeoutMs: 30_000, message: 'the match starts' });
  await c.waitFor(async () => (await board()).includes('Closing'), { timeoutMs: 120_000, message: 'Closing' });
  await c.player.walkTo(22, 20);
  await c.player.walkTo(22, 26);
  await c.player.walkTo(22, 29);
  c.record({ fps: 6 });
  await c.wait(600);
  await c.shot('door-open');
  await c.player.walkTo(22, 30);
  await c.player.press('KeyS');
  await c.waitFor(async () => ((await c.player.panel('auction:table')) ?? '').includes('Table A'), { message: 'back on the quay' });
  await c.wait(1200);
  await c.shot('back-on-quay');
  await c.stop('door');
});
