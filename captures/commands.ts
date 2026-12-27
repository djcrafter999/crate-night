import { capture } from '@flagstone-engine/cli';

/** #98: /title, /logbook, /rules and /leave typed in the real chat window, the last during a match (R31, R38, R39). */
export const commands = capture(async (c) => {
  await c.admin('logbook-set capture {"matches":7,"wins":3,"bestNight":512,"bestLot":214}');
  const panel = async (id: string) => (await c.player.panel(id)) ?? '';
  /** Types a line in the chat box key by key and takes a picture before sending it. */
  const type = async (line: string, shot: string) => {
    await c.player.press('Enter');
    for (const key of line) await c.player.press(key === ' ' ? 'Space' : key);
    await c.shot(shot, { clip: 'page' });
    await c.player.press('Enter');
  };
  await type('/title Sharp Eye', 'commands-title-typed');
  await c.waitFor(async () => (await panel('chat')).includes('You now show the title Sharp Eye.'), { message: 'the chat answers /title' });
  await c.player.say('/logbook');
  await c.waitFor(async () => (await panel('logbook:panel')).includes('Sharp Eye (shown)'), { message: '/logbook opens the Logbook' });
  await c.wait(600);
  await c.shot('commands-logbook', { clip: 'page' });
  await c.player.press('Escape');
  await type('/rules', 'commands-rules-typed');
  await c.waitFor(async () => (await panel('auction:rules')).includes('Win:'), { message: '/rules opens the rules card' });
  await c.wait(600);
  await c.shot('commands-rules', { clip: 'page' });
  await c.player.press('Escape');
  await c.waitFor(async () => (await c.player.panel('auction:rules')) === null, { message: 'Escape closes the rules card' });
  const bots = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  for (const [i, b] of bots.entries()) await c.admin(`teleport ${b.self().name} ${8 + i} 8`);
  await c.player.walkTo(12, 9);
  await c.player.walkTo(12, 8);
  await c.waitFor(async () => (await panel('auction:standings')).includes('capture (you), Sharp Eye'), { timeoutMs: 30_000, message: 'the match starts' });
  await type('/leave', 'commands-leave-typed');
  await c.waitFor(async () => (await panel('chat')).includes('You leave the hall for the quay.'), { message: 'the chat answers /leave' });
  await c.waitFor(() => bots[0]!.heard().some((l) => l.text.startsWith('capture has left the hall.')), { message: 'the others hear of it' });
  await c.wait(1000);
  await c.shot('commands-leave', { clip: 'page' });
});
