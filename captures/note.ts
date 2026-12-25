import { capture } from '@flagstone-engine/cli';

/** The note reader (R37): the player wins the Quiet Crate, which always holds a crate note, and reads note 1. Run on a copy with short phases. */
export const note = capture(async (c) => {
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Sealed bids') || (await board()).includes('sealed'), { timeoutMs: 120_000, message: 'the sealed bid' });
  await c.wait(500);
  await c.player.press('KeyB');
  await c.waitFor(async () => (await c.player.panel('logbook:note-left')) !== null || (await c.player.panel('logbook:note-right')) !== null, { timeoutMs: 60_000, message: 'the note reader opens' });
  await c.wait(1000);
  await c.shot('note-reader');
});
