import { capture } from '@flagstone-engine/cli';

/**
 * A short match to Closing (run on a copy of the game with short timings and
 * 2 rounds, see the M1 report): the bots step off one by one and the
 * player holds every other lot a little longer, and the standings and winner show at Closing (R6, R7, R24).
 */
export const closing = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Gathering'), { timeoutMs: 30_000, message: 'the match starts' });
  for (let lot = 0; lot < 8; lot++) {
    await c.waitFor(async () => (await board()).includes('Call'), { timeoutMs: 60_000, message: `Call ${lot + 1}` });
    await c.wait(200);
    await Promise.all(bots.map((b) => b.step('north')));
    if (lot % 2 === 1) await c.player.press('KeyW');
    if (lot === 5) c.record({ fps: 5 });
    await c.wait(500 + 500 * (lot % 4));
    await Promise.all(bots.slice(0, 2).map((b) => b.step('south')));
    await c.wait(1500 + 300 * lot);
    await bots[2]!.step('south');
    await c.wait(800);
    await c.player.press('KeyS');
    await c.waitFor(async () => (await board()).includes('Reveal'), { timeoutMs: 30_000, message: `Reveal ${lot + 1}` });
    await Promise.all(bots.map((b) => b.step('south').catch(() => undefined)));
  }
  await c.waitFor(async () => (await board()).includes('Closing'), { timeoutMs: 60_000, message: 'Closing' });
  await c.wait(1500);
  await c.shot('closing');
  await c.stop('end-of-night');
});
