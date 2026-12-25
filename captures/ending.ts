import { capture } from '@flagstone-engine/cli';

/** The ending beat (R41): an Archivist wins the Quiet Crate holding the Marigold's ledger; Vole reads it and Harrow leaves. Run on a copy with short phases whose Quiet Crate always holds the ledger. */
export const ending = capture(async (c) => {
  await c.admin('logbook-set capture {"matches":9,"notes":[1,2,3,4,5,6,7,8,9,10,11,12],"title":"Archivist"}');
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Sealed bids') || (await board()).includes('sealed'), { timeoutMs: 120_000, message: 'the sealed bid' });
  await c.wait(500);
  await c.player.press('KeyB');
  c.record({ fps: 4 });
  await c.waitFor(async () => (await c.player.panel('logbook:note-left')) !== null || (await c.player.panel('logbook:note-right')) !== null, { timeoutMs: 60_000, message: 'the reveal' });
  await c.wait(4000);
  await c.shot('ending');
  // The gallery, where Harrow stood.
  await c.admin('teleport capture 25 6');
  await c.wait(1500);
  await c.shot('ending-gallery');
  await c.stop('ending');
});
