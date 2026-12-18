import { capture } from '@flagstone-engine/cli';

/** A seat leaves the match (R31): it stays in the standings, marked "left", with its coin. Run on a copy with short phases. */
export const leave = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Preview'), { timeoutMs: 40_000, message: 'the Preview' });
  c.record({ fps: 5 });
  await c.wait(800);
  c.expect((await bots[2]!.command('auction-leave')).ok, 'cole leaves');
  await c.waitFor(async () => ((await c.player.panel('auction:standings')) ?? '').includes('(left)'), { message: 'the standings mark cole as left' });
  await c.wait(1200);
  await c.shot('left');
  await c.stop('leave');
});
