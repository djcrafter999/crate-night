import { capture } from '@flagstone-engine/cli';

/** Gullet Quay: Minnow's tips and the rules card from the notice board (M3). */
export const quay = capture(async (c) => {
  await c.admin('teleport capture 20 8 0 crate-night:quay');
  await c.wait(1500);
  c.record({ fps: 6 });
  await c.player.walkTo(19, 6);
  // Minnow at (18, 5): two tips, in order.
  await c.player.click(18, 5);
  await c.wait(700);
  await c.player.click(18, 5);
  await c.wait(1200);
  await c.shot('minnow');
  // The notice board at (20, 4) opens the rules card.
  await c.player.click(20, 4);
  await c.waitFor(async () => ((await c.player.panel('auction:rules')) ?? '').includes('Sign:'), { message: 'the rules card opens' });
  await c.wait(800);
  await c.shot('rules-card');
  await c.stop('quay');
});
