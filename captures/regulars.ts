import { capture } from '@flagstone-engine/cli';

/**
 * Two players sign and the house regulars fill the table (R3), then bid in
 * the lots from the hints alone (R32). Run on a copy of the game with
 * regulars after a few seconds and short phases.
 */
export const regulars = capture(async (c) => {
  const ann = await c.bot('ann');
  await c.admin('teleport ann 8 8');
  await c.player.walkTo(9, 9);
  await c.player.walkTo(9, 8);
  await c.waitFor(async () => ((await c.player.panel('auction:table')) ?? '').includes('Old Pell'), { timeoutMs: 30_000, message: 'regulars take the empty seats' });
  await c.wait(500);
  await c.shot('regulars-sign');
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Gathering'), { timeoutMs: 30_000, message: 'the match starts' });
  await c.waitFor(async () => (await board()).includes('Call'), { timeoutMs: 60_000, message: 'the first Call' });
  c.record({ fps: 6 });
  await ann.step('north');
  await c.player.press('KeyW');
  await c.waitFor(async () => (await board()).includes('Old Pell') || (await board()).includes('Nan Rook'), { timeoutMs: 10_000, message: 'a regular is in the lot' });
  await c.wait(1500);
  await c.shot('regulars-bid');
  await c.waitFor(async () => (await board()).includes('Reveal'), { timeoutMs: 60_000, message: 'the Reveal' });
  await c.wait(1500);
  await c.stop('regulars');
});
