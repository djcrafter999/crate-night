import { capture } from '@flagstone-engine/cli';

/** M4 playtest: a Customs Duty round (R35): the winner pays the price plus a tenth, shown on the lot board and in chat. Run on a copy whose twists are all Customs Duty. */
export const duty = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Twist:') && (await board()).includes('Call'), { timeoutMs: 180_000, message: 'a Call in the duty round' });
  c.record({ fps: 5 });
  await bots[0]!.step('north');
  await bots[1]!.step('north');
  await c.wait(2500);
  await bots[1]!.step('south');
  await c.waitFor(async () => (await c.player.panel('auction:lots')) !== null && ((await c.player.panel('auction:lots')) ?? '').includes('duty'), { timeoutMs: 20_000, message: 'the lot board shows the duty' });
  await c.wait(1500);
  await c.shot('duty');
  await c.stop('duty');
});
