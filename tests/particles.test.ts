import { readFileSync } from 'node:fs';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game, gameWith, SHORT_MATCH } from './support/game-copy.ts';
import { type Bot, bots, startMatch, stepOff, stepOn, toCall, untilPhase } from './support/hall.ts';

const quiet = JSON.parse(readFileSync(`${game}/content/quiet_crate/quiet_crate.json`, 'utf8')) as { manifest: { item: string }[] };
/** A short game whose Quiet Crate always holds the one item given. */
const quietOf = (item: string) =>
  gameWith(SHORT_MATCH, { 'content/quiet_crate/quiet_crate.json': { ...quiet, manifest: quiet.manifest.filter((r) => r.item === `crate-night:${item}`) } });
const bursts = (bot: Bot) => bot.events().filter((e) => e.name === 'particles:burst').map((e) => e.data as { id: string; at: unknown });
const glows = (bot: Bot) => ((bot.self().components['particles:emitters'] as { ids: string[] } | undefined)?.ids ?? []).includes('crate-night:p_pad_glow');

for (const [item, bid, profit, burst] of [
  ['pearl_pouch', 120, 150, 'crate-night:p_jackpot'],
  ['customs_seal', 80, -80, 'crate-night:p_dud'],
] as const) {
  scenario(`R23: the Reveal of a ${profit > 0 ? '+' : ''}${profit} lot sends a ${burst.slice(12)} burst over the crate, to the seats in its hall copy and nobody on the quay`, async (t) => {
    const world = await t.startGame(quietOf(item), { seed: 5 });
    const players = await bots(world, 4);
    const onlooker = await world.bot('onlooker');
    await startMatch(world, players);
    await untilPhase(world, 'sealed_bid');
    expect(await players[0]!.intent('auction:bid', { amount: bid })).toMatchObject({ ok: true });
    await untilPhase(world, 'last_reveal');
    await world.advance({ ticks: 2 });
    const reveal = players[0]!.events().find((e) => e.name === 'auction:reveal' && (e.data as { round: number }).round === 2)!.data as { profit: number };
    expect(reveal.profit).toBe(profit);
    const crate = players[0]!.find('The Quiet Crate')!;
    for (const b of players) {
      const last = bursts(b).filter((x) => x.at === crate.id);
      expect(last.map((x) => x.id), b.self().name).toEqual([burst]);
    }
    expect(bursts(onlooker)).toEqual([]);
  }, 60_000);
}

scenario('the pad glow follows the seats that are in the lot while the clock runs', async (t) => {
  const world = await t.startGame(game, { seed: 3 });
  const players = await bots(world, 4);
  const [p1, p2, p3] = players as [Bot, Bot, Bot, Bot];
  await startMatch(world, players);
  await toCall(world, 1, 1);
  await stepOn(world, [p1, p2, p3]);
  await untilPhase(world, 'clock', 1, 1);
  await world.advance({ ticks: 2 });
  expect([p1, p2, p3, players[3]!].map(glows)).toEqual([true, true, true, false]);
  await stepOff(world, [p3]);
  await world.advance({ ticks: 2 });
  expect([p1, p2, p3].map(glows)).toEqual([true, true, false]);
  await stepOff(world, [p2]);
  await world.advance({ ticks: 2 });
  // Knocked down to p1: nobody glows any more.
  expect([p1, p2, p3].map(glows)).toEqual([false, false, false]);
}, 60_000);

scenario('inspecting a crate sends the ring of motes to everyone in the hall', async (t) => {
  const world = await t.startGame(game, { seed: 4 });
  const players = await bots(world, 4);
  await startMatch(world, players);
  await untilPhase(world, 'preview', 1);
  await world.advance({ ticks: 2 });
  const p1 = players[0]!;
  const crate = p1.entities().find((e) => (e.components['auction:crate'] as { lot: number } | undefined)?.lot === 2)!;
  expect((await p1.moveTo(18, 19)).ok).toBe(true);
  expect(await p1.intent('auction:inspect', { entity: crate.id })).toMatchObject({ ok: true });
  await world.advance({ ticks: 2 });
  for (const b of players) expect(bursts(b)).toContainEqual(expect.objectContaining({ id: 'crate-night:p_inspect', at: crate.id }));
}, 60_000);
