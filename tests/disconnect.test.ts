import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { BOOTH_X } from '../map-scripts/hall.ts';
import { game, gameWith } from './support/game-copy.ts';
import { bots, clockEvents, startMatch, stepOn, toCall, untilPhase } from './support/hall.ts';

scenario('R30: a seat away when a Call ends is out of that lot; back during the Clock it is in its booth and bids in the next lot', async (t) => {
  const world = await t.startGame(game, { seed: 2 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  const [p1, p2, p3] = players;
  await startMatch(world, players);
  await untilPhase(world, 'preview', 1);
  p1!.close();
  // Away for longer than the engine keeps a disconnected character (10 s): the seat stays, with its coin.
  await world.advance({ seconds: 12 });
  expect(world.server.players().some((p) => p.name === 'p1')).toBe(false);
  const seat = () => auction.match()!.seatViews.find((s) => s.name === 'p1')!;
  expect(seat().coin).toBe(300);
  await toCall(world, 1, 1);
  await stepOn(world, [p2!, p3!]);
  await untilPhase(world, 'clock', 1, 1);
  await world.advance({ ticks: 2 });
  expect(clockEvents(p2!, 1, 1).at(-1)!.in).toEqual(['p2', 'p3']);
  // Back during the Clock: in its own booth, on the back tile.
  const back = await world.bot('p1');
  await world.advance({ ticks: 3 });
  expect(back.mapId()).toBe('crate-night:hall');
  const booth = seat().booth;
  expect([back.self().x, back.self().y]).toEqual([BOOTH_X[booth - 1], 10]);
  expect(seat().entity).toBe(back.self().id);
  // It hears the clock and can bid in the next lot.
  await toCall(world, 1, 2);
  await stepOn(world, [back, p2!]);
  await untilPhase(world, 'clock', 1, 2);
  await world.advance({ ticks: 2 });
  expect(clockEvents(back, 1, 2).at(-1)!.in).toEqual(['p1', 'p2']);
}, 60_000);

scenario('R30: back on the floor in a Sell break, and the bid panel in the Last Lot only when back', async (t) => {
  const world = await t.startGame(gameWith('{ rounds: 2, lotsPerRound: 1, gatheringMs: 1000, previewMs: 1000, callMs: 500, revealMs: 500, sellBreakMs: 20000, lastPreviewMs: 1000, sealedBidMs: 15000 }'), { seed: 2 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await untilPhase(world, 'reveal', 1, 1);
  players[0]!.close();
  await world.advance({ seconds: 12 });
  const back = await world.bot('p1');
  await world.advance({ ticks: 3 });
  expect(auction.match()!.phase).toBe('sell_break');
  // Logged out in its booth during a Reveal; back in a Sell break: on the floor outside its booth.
  const booth = auction.match()!.seatViews.find((s) => s.name === 'p1')!.booth;
  expect([back.self().x, back.self().y]).toEqual([BOOTH_X[booth - 1], 14]);
  // Away again through the sealed bid: no bid; another seat's bid wins.
  await untilPhase(world, 'sealed_bid');
  back.close();
  expect(await players[1]!.intent('auction:bid', { amount: 25 })).toEqual({ ok: true });
  await untilPhase(world, 'last_reveal');
  expect(auction.result()?.winner).toBe(players[1]!.self().id);
}, 60_000);

scenario('R30: a match whose humans are all away for 60 s ends at once, without Closing', async (t) => {
  const world = await t.startGame(gameWith('{ regularsAfterMs: 1000, countdownMs: 1000 }'), { seed: 3 });
  const auction = world.server.modules.use('auction');
  const humans = await bots(world, 2);
  await startMatch(world, humans);
  expect(auction.match()!.seatViews.map((s) => s.name)).toEqual(['p1', 'p2', 'Old Pell', 'Nan Rook']);
  await untilPhase(world, 'preview', 1);
  humans[0]!.close();
  await world.advance({ seconds: 5 });
  humans[1]!.close();
  await world.advance({ seconds: 59 });
  expect(auction.match()).not.toBeNull();
  await world.advance({ seconds: 2 });
  expect(auction.match()).toBeNull();
  expect(auction.matches()).toEqual([]);
  // Logging in again after it ended: on the quay.
  const again = await world.bot('p1');
  await world.advance({ ticks: 2 });
  expect(again.mapId()).toBe('crate-night:quay');
}, 60_000);

scenario('R30: the standings mark a seat away as soon as its tab closes, and clear the mark when it is back', async (t) => {
  const world = await t.startGame(game, { seed: 2 });
  const players = await bots(world, 4);
  const [p1, p2] = players;
  await startMatch(world, players);
  await untilPhase(world, 'preview', 1);
  const p1Shown = () =>
    (p2!.events().filter((e) => e.name === 'auction:standings').at(-1)!.data as { seats: { name: string; away?: string }[] }).seats.find((s) => s.name === 'p1')!;
  expect(p1Shown().away).toBeUndefined();
  p1!.close();
  // Within the engine's linger time the character still stands in the hall, and the seat already shows as away.
  await world.advance({ seconds: 1 });
  expect(p1Shown().away).toBe('away');
  await world.bot('p1');
  await world.advance({ ticks: 3 });
  expect(p1Shown().away).toBeUndefined();
}, 60_000);
