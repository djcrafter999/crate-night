import { capture } from '@flagstone-engine/cli';

/** M5: the quay's lamps with their flicker motes (p_lamp) and the flickering flame tile. */
export const lamps = capture(async (c) => {
  await c.admin('teleport capture 11 6 0 crate-night:quay');
  await c.wait(3000);
  c.record({ fps: 8 });
  await c.wait(2500);
  await c.shot('lamps');
  await c.stop('lamps');
});
