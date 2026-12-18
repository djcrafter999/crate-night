import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';
import { type Bot, bots, startMatch, untilPhase } from './support/hall.ts';

/** The plinth crate of a lot, as a bot sees it. */
const crateOf = (bot: Bot, lot: number): number => {
  const e = bot.entities().find((x) => (x.components['auction:crate'] as { lot: number; where: string } | undefined)?.lot === lot);
  if (e === undefined) throw new Error(`no crate for lot ${lot}`);
  return e.id;
};
const answers = (bot: Bot) => bot.events().filter((e) => e.name === 'auction:inspect').map((e) => e.data as { round: number; lot: number; items: number });

scenario('R13: inspect tells an adjacent, still seat the item count, privately, once per Preview', async (t) => {
  const world = await t.startGame(game, { seed: 4 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  const [p1, p2, p3, p4] = players as [Bot, Bot, Bot, Bot];
  await startMatch(world, players);
  await untilPhase(world, 'preview', 1);
  await world.advance({ ticks: 2 });
  const count = (lot: number) => [...auction.lots()[lot - 1]!.contents.values()].reduce((n, c) => n + c, 0);

  // Two tiles away from lot 1's crate (plinth at 12, 18): refused.
  expect((await p1.moveTo(12, 20)).ok).toBe(true);
  expect(await p1.intent('auction:inspect', { entity: crateOf(p1, 1) })).toMatchObject({ ok: false, code: 'too_far' });

  // Diagonally next to it: after 2 s standing still p1 alone learns the count.
  expect((await p1.moveTo(13, 19)).ok).toBe(true);
  expect(await p1.intent('auction:inspect', { entity: crateOf(p1, 1) })).toMatchObject({ ok: true });
  await world.advance({ ms: 1900 });
  expect(answers(p1)).toEqual([]);
  await world.advance({ ms: 200 });
  expect(answers(p1)).toEqual([{ round: 1, lot: 1, items: count(1) }]);
  // Everyone saw p1 lean in; nobody else heard the count.
  for (const b of [p2, p3, p4]) {
    expect(answers(b)).toEqual([]);
    expect(b.events().some((e) => e.name === 'auction:inspecting' && (e.data as { name: string }).name === 'p1')).toBe(true);
    expect(JSON.stringify(b.events().filter((e) => e.name !== 'auction:lots' && e.name !== 'auction:standings'))).not.toContain(`"items":`);
  }

  // A second inspect in the same Preview is refused, even of another crate.
  expect((await p1.moveTo(17, 19)).ok).toBe(true);
  expect(await p1.intent('auction:inspect', { entity: crateOf(p1, 2) })).toMatchObject({ ok: false, code: 'already_inspected' });

  // p2 leans in to lot 3 (plinth at 25, 18) and moves after 1 s: cancelled, not used up.
  expect((await p2.moveTo(25, 19)).ok).toBe(true);
  expect(await p2.intent('auction:inspect', { entity: crateOf(p2, 3) })).toMatchObject({ ok: true });
  await world.advance({ ms: 1000 });
  await p2.step('east');
  await world.advance({ ms: 2000 });
  expect(answers(p2)).toEqual([]);
  // From the new tile (26, 19), still next to the crate, it can inspect again.
  expect(await p2.intent('auction:inspect', { entity: crateOf(p2, 3) })).toMatchObject({ ok: true });
  await world.advance({ ms: 2100 });
  expect(answers(p2)).toEqual([{ round: 1, lot: 3, items: count(3) }]);

  // Outside a Preview the crates cannot be inspected; the next Preview gives a fresh inspect.
  await untilPhase(world, 'call', 1, 1);
  expect(await p3.intent('auction:inspect', { entity: crateOf(p3, 4) })).toMatchObject({ ok: false, code: 'not_in_preview' });
  await untilPhase(world, 'preview', 2);
  await world.advance({ ticks: 2 });
  world.command('teleport p1 13 19');
  await world.advance({ ticks: 2 });
  expect(await p1.intent('auction:inspect', { entity: crateOf(p1, 1) })).toMatchObject({ ok: true });
  await world.advance({ ms: 2100 });
  expect(answers(p1).at(-1)).toEqual({ round: 2, lot: 1, items: count(1) });
}, 60_000);
