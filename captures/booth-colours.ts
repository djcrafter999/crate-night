import { capture } from '@flagstone-engine/cli';

/**
 * A full table: every player wears its booth's colour in the hall, on the
 * floor and in the booths. Run on a copy of the game with short phases.
 */
export const boothColours = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole', 'dina', 'edda', 'finn', 'gus'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${i < 4 ? 8 + i : 9 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  await c.wait(500);
  await c.shot('quay');
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Gathering'), { timeoutMs: 30_000, message: 'the match starts' });
  await c.wait(1000);
  await c.shot('gathering');
  c.record({ fps: 8 });
  await c.player.walkTo(16, 20);
  await c.stop('walk');
  await c.waitFor(async () => (await board()).includes('Call'), { timeoutMs: 60_000, message: 'the first Call' });
  await c.wait(800);
  await c.shot('booths');
});
