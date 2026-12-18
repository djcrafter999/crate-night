import { capture } from '@flagstone-engine/cli';

/**
 * The M3 playtest (milestones.md): four at table A (the browser player and
 * three bots), two at table B. Table B gets regulars, both matches run, the
 * hall chat stays in each hall copy, and a seat that closes its tab mid-lot
 * and opens it again is back in its booth. Run on a copy of the game with
 * short phases and regulars after a few seconds.
 */
export const playtest = capture(async (c) => {
  const a = await Promise.all(['ann', 'bram', 'cole'].map((n) => c.bot(n)));
  const b = await Promise.all(['dot', 'eli'].map((n) => c.bot(n)));
  // Both tables in use: three at A, two at B, and the player walks up to sign at A.
  for (const [i, bot] of b.entries()) await c.admin(`teleport ${bot.self().name} ${24 + i} 8`);
  for (const [i, bot] of a.entries()) await c.admin(`teleport ${bot.self().name} ${8 + i} 8`);
  await c.player.walkTo(17, 11);
  await c.player.walkTo(16, 10);
  await c.waitFor(async () => ((await c.player.panel('auction:table')) ?? '').includes('dot'), { message: 'table B lists dot' });
  await c.wait(1000);
  await c.shot('quay-two-tables');
  c.record({ fps: 5 });
  await c.waitFor(async () => ((await c.player.panel('auction:table')) ?? '').includes('Old Pell'), { timeoutMs: 30_000, message: 'table B gets regulars' });
  await c.player.walkTo(15, 9);
  await c.player.walkTo(15, 8);
  await c.waitFor(async () => ((await c.player.panel('auction:table')) ?? '').includes('Match starts in'), { message: 'table A counts down' });
  await c.wait(1500);
  await c.shot('quay-regulars');
  await c.stop('playtest-quay');

  // Both matches run, each in its own hall copy.
  const board = async () => (await c.player.panel('auction:clock')) ?? '';
  await c.waitFor(async () => (await board()).includes('Gathering'), { timeoutMs: 40_000, message: 'match A gathers' });
  const phases = (bot: (typeof b)[number]) => bot.events().filter((e) => e.name === 'auction:phase').length;
  await c.waitFor(() => phases(b[0]!) > 0, { timeoutMs: 40_000, message: 'match B gathers' });
  // Hall chat stays in each hall.
  await a[0]!.say('table A here, anyone smell saffron?', 'auction:hall');
  await b[0]!.say('table B here, these crates are heavy', 'auction:hall');
  await c.wait(1000);
  c.expect(a[1]!.heard().some((l) => l.text.includes('table A here')), 'bram hears ann in hall A');
  c.expect(b[1]!.heard().some((l) => l.text.includes('table B here')), 'eli hears dot in hall B');
  c.expect(!a.some((x) => x.heard().some((l) => l.text.includes('table B here'))), 'nobody in hall A hears hall B');
  c.expect(!b.some((x) => x.heard().some((l) => l.text.includes('table A here'))), 'nobody in hall B hears hall A');
  await c.wait(500);
  await c.shot('hall-chat');

  // Close a tab mid-lot and open it again.
  await c.waitFor(async () => (await board()).includes('Call'), { timeoutMs: 60_000, message: 'the first Call' });
  c.record({ fps: 5 });
  await a[0]!.step('north');
  await a[1]!.step('north');
  await c.waitFor(async () => (await board()).includes('In: '), { timeoutMs: 10_000, message: 'the clock runs' });
  a[1]!.close();
  await c.waitFor(async () => ((await c.player.panel('auction:standings')) ?? '').includes('(away)'), { timeoutMs: 10_000, message: 'bram shows as away' });
  await c.wait(1000);
  await c.shot('tab-closed');
  await c.wait(2000);
  const bram = await c.bot('bram');
  await c.waitFor(() => bram.mapId() === 'crate-night:hall', { timeoutMs: 15_000, message: 'bram is back in the hall' });
  await c.waitFor(async () => !((await c.player.panel('auction:standings')) ?? '').includes('(away)'), { timeoutMs: 10_000, message: 'bram is no longer away' });
  await c.wait(1500);
  await c.shot('tab-reopened');
  await c.stop('playtest-hall');
});
