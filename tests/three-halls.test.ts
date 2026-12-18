import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { gameWith } from './support/game-copy.ts';
import { type Bot, type ClockData, clockEvents, sign, SIGN_PADS, SIGN_PADS_B } from './support/hall.ts';

/** Three groups of four, each with a name nobody in the other groups shares. */
const GROUPS = ['amber', 'birch', 'cedar'] as const;
/** What each seat (by booth order of signing) pays at most for a lot: one never bids. */
const CEILINGS = [0, 30, 55, 90];
const step = (price: number) => (price < 60 ? 2 : price < 150 ? 5 : 10);
/** Events a seat gets that name the quay table, not its match: left out of the leak checks. */
const QUAY_ONLY = new Set(['auction:table']);

const CONFIG =
  '{ rounds: 2, lotsPerRound: 2, gatheringMs: 30000, previewMs: 6000, callMs: 500, revealMs: 500, sellBreakMs: 1000, lastPreviewMs: 1000, sealedBidMs: 1500, lastRevealMs: 1000, lastCallMs: 1000, closingMs: 3000 }';

interface Group {
  name: (typeof GROUPS)[number];
  bots: Bot[];
  key: string;
  /** Index into each bot's events() where its match began. */
  from: Map<Bot, number>;
  /** Every entity id its seats saw in their hall copy. */
  seen: Set<number>;
  paid: Map<string, number>;
  sold: number;
  /** Each round's lots as the server held them at the round's Preview. */
  lots: Map<number, unknown[]>;
  said: boolean;
  closed: boolean;
}

scenario('R33, R4: three matches at once in three hall copies never leak into each other and all add up', async (t) => {
  const world = await t.startGame(gameWith(CONFIG), { seed: 11 });
  const auction = world.server.modules.use('auction');
  const inventory = world.server.modules.use('inventory');
  const groups: Group[] = [];
  for (const name of GROUPS) {
    const list = await world.bots(...[1, 2, 3, 4].map((i) => `${name}${i}`));
    groups.push({ name, bots: list, key: '', from: new Map(), seen: new Set(), paid: new Map(), sold: 0, lots: new Map(), said: false, closed: false });
  }
  // Amber at table A and birch at table B sign together; cedar signs at table A once amber's match has left it.
  // Each seat starts just below its pad.
  const place = async (g: Group, pads: typeof SIGN_PADS) => {
    for (const [i, b] of g.bots.entries()) world.command(`teleport ${b.self().name} ${pads[i]!.x} ${pads[i]!.y + 1}`);
    await world.advance({ ticks: 2 });
    for (const [i, b] of g.bots.entries()) await sign(b, i, world, pads);
  };
  const started = async (g: Group) => {
    const ids = g.bots.map((b) => b.self().id);
    const mine = () => auction.matches().find((m) => m.seats.some((s) => ids.includes(s)));
    for (let i = 0; i < 2000 && mine() === undefined; i++) await world.advance({ ticks: 1 });
    await world.advance({ ticks: 2 });
    g.key = mine()!.key;
    for (const b of g.bots) g.from.set(b, b.events().length);
  };
  await place(groups[0]!, SIGN_PADS);
  await place(groups[1]!, SIGN_PADS_B);
  await started(groups[0]!);
  await started(groups[1]!);
  await place(groups[2]!, SIGN_PADS);
  await started(groups[2]!);
  expect(auction.matches().map((m) => [m.key, m.table])).toEqual([
    ['match-1', 'A'],
    ['match-2', 'B'],
    ['match-3', 'A'],
  ]);
  for (const g of groups) for (const b of g.bots) expect(world.server.world.instanceOf(b.self().id as EntityId)?.instanceKey).toBe(g.key);

  // Play all three at once: step on at the Call when the opening is within the ceiling, off when the next price passes it.
  const counted = new Set<string>();
  /** Ticks on which all three matches were past their Gathering and not yet closing. */
  let together = 0;
  for (let guard = 0; guard < 60_000 && groups.some((g) => !g.closed); guard++) {
    const actions: Promise<unknown>[] = [];
    if (groups.every((g) => !['gathering', 'closing'].includes(auction.match(g.key)?.phase ?? 'closing'))) together += 1;
    for (const g of groups) {
      if (g.closed) continue;
      const m = auction.match(g.key)!;
      for (const b of g.bots) for (const e of b.entities()) g.seen.add(e.id as number);
      if (m.phase === 'preview' && !g.lots.has(m.round)) g.lots.set(m.round, auction.lots(g.key).map((l) => l.hints));
      if (m.phase === 'preview' && !g.said) {
        g.said = true;
        actions.push(g.bots[0]!.say(`${g.name} says the fish crate smells off`, 'auction:hall'));
      }
      const lot = m.lot > 0 ? auction.lots(g.key)[m.lot - 1]?.hints : undefined;
      for (const [i, b] of g.bots.entries()) {
        const seat = m.seatViews.find((s) => s.entity === b.self().id)!;
        const padX = 14 + 2 * (seat.booth - 1);
        const onPad = b.self().x === padX && b.self().y === 9;
        const inBooth = b.self().x === padX && b.self().y === 10;
        if (b.self().moving) continue;
        if (m.phase === 'call' && lot !== undefined && inBooth && CEILINGS[i]! >= lot.opening) actions.push(b.step('north'));
        if (m.phase === 'clock' && onPad && lot !== undefined) {
          const c: ClockData | undefined = clockEvents(b, m.round, m.lot).at(-1);
          if (c !== undefined && c.price + step(c.price) > CEILINGS[i]!) actions.push(b.step('south'));
        }
        if (m.phase === 'reveal' && onPad) actions.push(b.step('south'));
        if (m.phase === 'sealed_bid' && i === 3 && lot !== undefined && !counted.has(`${g.name} sealed`)) {
          counted.add(`${g.name} sealed`);
          actions.push(b.intent('auction:bid', { amount: Math.min(inventory.currency(b.self().id as EntityId), Math.max(lot.opening, 60)) }));
        }
      }
    }
    if (actions.length > 0) await Promise.all(actions);
    await world.advance({ ticks: 1 });
    for (const g of groups) {
      // Prices paid, from the Reveals the match's first seat receives.
      for (const e of g.bots[0]!.events().slice(g.from.get(g.bots[0]!))) {
        if (e.name !== 'auction:reveal') continue;
        const r = e.data as { round: number; lot: number; winner: string | null; price: number };
        const key = `${g.name} ${r.round}/${r.lot}`;
        if (counted.has(key)) continue;
        counted.add(key);
        if (r.winner === null) continue;
        g.paid.set(r.winner, (g.paid.get(r.winner) ?? 0) + r.price);
        g.sold += 1;
      }
      // At Closing every seat's coin is 300 minus what it paid, and the standings say so.
      if (!g.closed && auction.match(g.key)?.phase === 'closing') {
        await world.advance({ ticks: 2 });
        g.closed = true;
        const closing = g.bots[0]!.events().find((e) => e.name === 'auction:closing')?.data as { standings: { name: string; coin: number }[] };
        let total = 0;
        for (const b of g.bots) {
          const name = b.self().name!;
          const coin = inventory.currency(b.self().id as EntityId);
          expect(coin, name).toBe(300 - (g.paid.get(name) ?? 0));
          expect(closing.standings.find((s) => s.name === name)?.coin, name).toBe(coin);
          total += coin;
        }
        expect(closing.standings.map((s) => s.name).sort()).toEqual(g.bots.map((b) => b.self().name!).sort());
        expect(total).toBe(1200 - [...g.paid.values()].reduce((a, n) => a + n, 0));
      }
    }
  }
  for (const g of groups) expect(g.closed, g.name).toBe(true);
  // The three really ran at once: over 20 s of play (20 ticks a second) with all three past their Gathering.
  expect(together).toBeGreaterThan(20 * 20);
  // Somebody bought something in every match.
  for (const g of groups) expect(g.sold, g.name).toBeGreaterThan(0);

  for (const g of groups) {
    const others = groups.filter((o) => o !== g);
    const foreignIds = new Set(others.flatMap((o) => [...o.seen]));
    for (const b of g.bots) {
      const who = b.self().name!;
      const events = b.events().slice(g.from.get(b)).filter((e) => !QUAY_ONLY.has(e.name));
      // No event (auction, sound, particle) names a seat of another match or points at an entity in another copy.
      for (const e of events) {
        const text = JSON.stringify(e.data);
        for (const o of others) expect(text.includes(o.name), `${who} got ${e.name} ${text}`).toBe(false);
        const d = e.data as { at?: unknown; entity?: unknown; crate?: unknown };
        for (const id of [d.at, d.entity, d.crate]) if (typeof id === 'number') expect(foreignIds.has(id), `${who} got ${e.name} ${text}`).toBe(false);
      }
      // No chat line from another match: the hall channel carries only this match's line.
      for (const line of b.heard()) for (const o of others) expect(`${line.from ?? ''} ${line.text}`.includes(o.name), `${who} heard ${line.text}`).toBe(false);
      expect(b.heard().filter((l) => l.channel === 'auction:hall').map((l) => l.text)).toEqual([`${g.name} says the fish crate smells off`]);
      // Its phases run once, in order (another match's phases would interleave).
      const phases = events
        .filter((e) => e.name === 'auction:phase')
        .map((e) => e.data as { phase: string; round: number; lot: number })
        .map((p) => `${p.phase} ${p.round}/${p.lot}`)
        .filter((p, i, all) => p !== all[i - 1]);
      expect(phases.filter((p) => p.startsWith('preview') || p.startsWith('closing') || p.startsWith('last_preview')), who).toEqual(['preview 1/0', 'preview 2/0', 'last_preview 3/0', 'closing 3/0']);
      // The hints it was shown are its own match's lots.
      const shown = events.filter((e) => e.name === 'auction:lots').map((e) => e.data as { round: number; lots: unknown[] });
      for (const [round, lots] of g.lots) expect(shown.filter((s) => s.round === round).map((s) => s.lots), `${who} round ${round}`).toEqual([lots]);
      // It heard one gavel per lot sold in its own match, and no other.
      const gavels = events.filter((e) => e.name === 'audio:play' && (e.data as { id: string }).id === 'crate-night:snd_gavel');
      expect(gavels.length, who).toBe(g.sold);
      const reveals = events.filter((e) => e.name === 'auction:reveal');
      expect(reveals.length, who).toBe(5);
    }
  }
}, 240_000);
