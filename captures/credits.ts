import { capture } from '@flagstone-engine/cli';

/** #65: R opens the rules card on the quay; its Credits button (or H) opens the credits panel. */
export const credits = capture(async (c) => {
  await c.wait(1000);
  await c.player.press('KeyR');
  await c.waitFor(async () => ((await c.player.panel('auction:rules')) ?? '').includes('Credits'), { message: 'the rules card with its Credits button' });
  await c.shot('rules-card');
  await c.player.press('KeyH');
  await c.waitFor(async () => ((await c.player.panel('auction:credits')) ?? '').includes('License'), { message: 'the credits panel' });
  await c.wait(500);
  await c.shot('credits');
});
