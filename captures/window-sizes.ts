import { capture } from '@flagstone-engine/cli';

/**
 * The lot board stays clear of the clock board (top centre). Run with each `--size` to check,
 * such as 800x600 and 1920x1080, on a copy with one round of one lot.
 */
export const windowSizes = capture(async (c) => {
  const names = ['Bartholomew_Reed', 'ann', 'Wilhelmina_Frost', 'Montgomery_Wells', 'Christabel_Moore', 'gus', 'Maximilian_Stone'];
  const bots = await Promise.all(names.map((n) => c.bot(n)));
  const pads = [8, 9, 10, 11, 13, 14, 15];
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${pads[i]} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('The Call'), { timeoutMs: 90_000, message: 'the Call' });
  await c.wait(700);
  for (const b of bots) await b.step('north');
  await c.player.press('KeyW');
  await c.waitFor(async () => (await board()).includes('The clock is running'), { timeoutMs: 20_000, message: 'the Clock' });
  await c.wait(1200);
  await c.shot('clock');
  for (const b of bots) await b.step('south');
  await c.waitFor(async () => (await board()).includes('Reveal'), { timeoutMs: 60_000, message: 'the Reveal' });
  await c.wait(700);
  await c.shot('reveal');
  await c.waitFor(async () => (await c.player.panel('auction:bid')) !== null, { timeoutMs: 60_000, message: 'the bid panel' });
  await c.wait(700);
  await c.shot('sealed-bid');
});
