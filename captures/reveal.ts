import { capture } from '@flagstone-engine/cli';

/**
 * A full short night (run on a copy with 1 round of 2 lots): the player wins
 * both lots alone at the opening price, the crates crack with their bursts,
 * and the lot board shows contents, value, price and profit (R22 to R24);
 * then the Last Lot and Closing.
 */
export const reveal = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  for (let lot = 1; lot <= 2; lot++) {
    await c.waitFor(async () => (await board()).includes(`lot ${lot}: The Call`), { timeoutMs: 120_000, message: `the Call of lot ${lot}` });
    await c.wait(300);
    await c.player.press('KeyW');
    if (lot === 2) {
      await bots[1]!.step('north');
      c.record({ fps: 10 });
      await c.waitFor(async () => (await board()).includes('The clock is running'), { timeoutMs: 10_000, message: 'the clock' });
      await c.wait(2200);
      await bots[1]!.step('south');
    }
    await c.waitFor(async () => (await board()).includes('Reveal'), { timeoutMs: 30_000, message: `the Reveal of lot ${lot}` });
    await c.wait(300);
    await c.shot(`reveal-${lot}`);
    await c.player.press('KeyS');
  }
  await c.wait(2500);
  await c.stop('reveal');
});
