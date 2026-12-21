import { capture } from '@flagstone-engine/cli';

/** #121: the Logbook, a centre window, draws above the chat window and the signing table's HUD. */
export const windows = capture(async (c) => {
  await c.admin('logbook-set capture {"matches":7,"wins":10,"bestNight":512,"bestLot":214,"notes":[1,2,3,4,5,6],"sets":{"crate-night:set_cabin":1},"title":"Sharp Eye"}');
  await c.player.press('KeyL');
  await c.waitFor(async () => ((await c.player.panel('logbook:panel')) ?? '').includes('Sharp Eye (shown)'), { message: 'the Logbook opens' });
  await c.wait(800);
  await c.shot('logbook-above');
});
