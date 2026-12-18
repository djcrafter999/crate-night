import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { gameWith, SHORT_MATCH } from './support/game-copy.ts';
import { type Bot, bots, startMatch, untilPhase } from './support/hall.ts';

interface Reveal {
  round: number;
  winner: string | null;
  price: number;
  value: number;
  band: string;
  bids?: { name: string; amount: number }[];
}
const lastReveal = (bot: Bot) =>
  bot
    .events()
    .filter((e) => e.name === 'auction:reveal')
    .map((e) => e.data as Reveal)
    .find((r) => r.round === 2);

/** Starts a short match with history kept, and advances to the sealed bid. */
async function toSealedBid(t: Parameters<Parameters<typeof scenario>[1]>[0], seed = 1) {
  const world = await t.startGame(gameWith(SHORT_MATCH), { seed });
  const players = await Promise.all(['p1', 'p2', 'p3', 'p4'].map((n) => world.bot(n, { history: 1_000_000 })));
  await startMatch(world, players);
  await untilPhase(world, 'sealed_bid');
  await world.advance({ ticks: 1 });
  return { world, players: players as [Bot, Bot, Bot, Bot] };
}

scenario('R29: bids of 120, 90 and 150 give the Quiet Crate to 150 at 150; every bid shows at the Reveal', async (t) => {
  const { world, players } = await toSealedBid(t);
  const [p1, p2, p3, p4] = players;
  const inventory = world.server.modules.use('inventory');
  const auction = world.server.modules.use('auction');
  const m = auction.match()!;
  expect(m.endsAt! - world.server.world.tick).toBeGreaterThan(290); // 15 s
  expect(await p1.intent('auction:bid', { amount: 100 })).toMatchObject({ ok: true });
  expect(await p1.intent('auction:bid', { amount: 120 })).toMatchObject({ ok: true }); // changed
  expect(await p2.intent('auction:bid', { amount: 90 })).toMatchObject({ ok: true });
  expect(await p3.intent('auction:bid', { amount: 150 })).toMatchObject({ ok: true });
  const contents = [...auction.lots()[0]!.contents];
  await untilPhase(world, 'last_reveal');
  await world.advance({ ticks: 2 });
  for (const b of players) {
    const r = lastReveal(b)!;
    expect(r).toMatchObject({ winner: 'p3', price: 150 });
    expect(r.bids).toEqual([
      { name: 'p3', amount: 150 },
      { name: 'p1', amount: 120 },
      { name: 'p2', amount: 90 },
    ]);
  }
  // The winner pays its own bid and gets the contents; the others pay nothing.
  expect(inventory.currency(p3.self().id as EntityId)).toBe(150);
  for (const [item, n] of contents) expect(inventory.count(p3.self().id as EntityId, item)).toBe(n);
  for (const b of [p1, p2, p4]) expect(inventory.currency(b.self().id as EntityId)).toBe(300);
  expect(p4.heard().some((l) => l.channel === 'system' && l.text.includes('Sealed bids: p3 150, p1 120, p2 90.'))).toBe(true);
  // The Reveal lasts 8 s, then Last Call.
  await world.advance({ ms: 8000 });
  expect(auction.match()!.phase).toBe('last_call');
}, 60_000);

scenario('R29: a bid over the seat\'s coin, under 20, or outside the sealed bid is refused', async (t) => {
  const { world, players } = await toSealedBid(t);
  const [p1] = players;
  expect(await p1.intent('auction:bid', { amount: 301 })).toMatchObject({ ok: false, code: 'over_coin' });
  expect(await p1.intent('auction:bid', { amount: 19 })).toMatchObject({ ok: false, code: 'below_opening' });
  expect(await p1.intent('auction:bid', { amount: 300 })).toMatchObject({ ok: true });
  expect(await p1.intent('auction:bid', { amount: 20 })).toMatchObject({ ok: true });
  await untilPhase(world, 'last_reveal');
  expect(await p1.intent('auction:bid', { amount: 50 })).toMatchObject({ ok: false, code: 'not_bidding' });
  await world.advance({ ticks: 2 });
  expect(lastReveal(p1)).toMatchObject({ winner: 'p1', price: 20, bids: [{ name: 'p1', amount: 20 }] });
}, 60_000);

scenario('R29: no client receives another seat\'s bid, or whether it bid, before the Reveal', async (t) => {
  const { world, players } = await toSealedBid(t);
  const amounts = [137, 91, 153, 211];
  const before = players.map((b) => b.received.length);
  for (const [i, b] of players.entries()) {
    if (i === 3) continue; // p4 does not bid
    await b.intent('auction:bid', { amount: amounts[i]! });
    await world.advance({ ticks: 3 });
  }
  await untilPhase(world, 'last_reveal');
  for (const [i, b] of players.entries()) {
    // Everything received during the sealed bid, up to the message that starts the Reveal.
    const fresh = b.received.slice(before[i]);
    const end = fresh.findIndex((m) => JSON.stringify(m).includes('last_reveal'));
    expect(end).toBeGreaterThan(0);
    const text = JSON.stringify(fresh.slice(0, end));
    for (const [j, amount] of amounts.entries()) if (j !== i) expect(text.includes(String(amount)), `${b.self().name} saw ${amount}`).toBe(false);
    for (const other of ['p1', 'p2', 'p3', 'p4'].filter((n) => n !== b.self().name)) expect(text).not.toMatch(new RegExp(`your_bid.*${other}|${other}.*your_bid`));
    // Each bidder was told its own bid.
    if (i < 3) expect(b.events().some((e) => e.name === 'auction:your_bid' && (e.data as { amount: number }).amount === amounts[i])).toBe(true);
  }
  await world.advance({ ticks: 2 });
  expect(lastReveal(players[0])).toMatchObject({ winner: 'p3', price: 153 });
}, 60_000);

scenario('R29: two equal top bids are drawn with the seeded RNG; no bids passes the crate in', async (t) => {
  const winners = new Set<string>();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const { world, players } = await toSealedBid(t, seed);
    await players[0].intent('auction:bid', { amount: 100 });
    await players[1].intent('auction:bid', { amount: 100 });
    await players[2].intent('auction:bid', { amount: 60 });
    await untilPhase(world, 'last_reveal');
    await world.advance({ ticks: 2 });
    const r = lastReveal(players[3])!;
    expect(['p1', 'p2']).toContain(r.winner);
    expect(r.price).toBe(100);
    winners.add(r.winner!);
  }
  expect(winners).toEqual(new Set(['p1', 'p2']));

  const { world, players } = await toSealedBid(t, 11);
  await untilPhase(world, 'last_reveal');
  await world.advance({ ticks: 2 });
  expect(lastReveal(players[0])).toMatchObject({ winner: null, band: 'passed', bids: [] });
  for (const b of players) expect(world.server.modules.use('inventory').currency(b.self().id as EntityId)).toBe(300);
}, 120_000);
