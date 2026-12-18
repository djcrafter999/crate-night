import { Rng } from '@flagstone-engine/sim';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { drawRound, rollContents, SMELLS } from '../modules/auction/lots.ts';
import type { LotDraw, Origin } from '../modules/auction/shared.ts';
import { game } from './support/game-copy.ts';
import { bots, startMatch, untilPhase } from './support/hall.ts';

const one = (item: string, weight = 1) => ({ item, weight, min: 1, max: 1 });

test('R9: a small crate holds 2 rolls and a large one 4; the same item stacks', () => {
  const distinct: Origin = { name: 'x', stencil: 'X', manifest: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((i) => one(i)) };
  for (let seed = 1; seed <= 50; seed++) {
    const rng = new Rng(seed);
    const total = (m: Map<string, number>) => [...m.values()].reduce((n, c) => n + c, 0);
    expect(total(rollContents(rng, distinct, 2))).toBe(2);
    expect(total(rollContents(rng, distinct, 4))).toBe(4);
  }
  const single: Origin = { name: 'y', stencil: 'Y', manifest: [{ item: 'rope', weight: 1, min: 2, max: 2 }] };
  expect([...rollContents(new Rng(7), single, 4)]).toEqual([['rope', 8]]);
});

test('R8: no round draws a second lot past its maxPerRound (1,000 rounds)', () => {
  const draw: LotDraw = {
    origins: [
      { origin: 'north', weight: 20 },
      { origin: 'unmarked', weight: 60, maxPerRound: 1 },
    ],
    sizes: [{ size: 'small', weight: 1 }],
  };
  const rng = new Rng(11);
  let seen = 0;
  for (let i = 0; i < 1000; i++) {
    const n = drawRound(rng, draw, 4).filter((l) => l.origin === 'unmarked').length;
    expect(n).toBeLessThanOrEqual(1);
    seen += n;
  }
  expect(seen).toBeGreaterThan(900);
});

test('R8: the real lot draw gives Unmarked lots, never two in a round (2,000 rounds)', () => {
  const draw = JSON.parse(readFileSync(`${game}/content/lot_draw/lot_draw.json`, 'utf8')) as LotDraw;
  expect(draw.origins.map((o) => o.origin.replace('crate-night:origin_', '')).sort()).toEqual(
    ['gullrock', 'kettlemouth', 'lisle', 'northfold', 'saffra', 'unmarked'],
  );
  const rng = new Rng(3);
  const seen = new Map<string, number>();
  for (let i = 0; i < 2000; i++) {
    const round = drawRound(rng, draw, 4);
    expect(round.filter((l) => l.origin === 'crate-night:origin_unmarked').length).toBeLessThanOrEqual(1);
    for (const l of round) seen.set(l.origin, (seen.get(l.origin) ?? 0) + 1);
  }
  // Every port turns up; Unmarked (weight 10 of 100, at most one a round) in roughly a third of rounds.
  expect(seen.size).toBe(6);
  expect(seen.get('crate-night:origin_unmarked')).toBeGreaterThan(400);
});

for (const seed of [1, 2, 3]) {
  scenario(`R9 to R12: each lot's hints are true to its contents (seed ${seed})`, async (t) => {
    const world = await t.startGame(game, { seed });
    const inventory = world.server.modules.use('inventory');
    const auction = world.server.modules.use('auction');
    const players = await bots(world, 4);
    await startMatch(world, players);
    const stencils: Record<string, string> = {
      'crate-night:origin_northfold': 'NORTHFOLD',
      'crate-night:origin_saffra': 'SAFFRA',
      'crate-night:origin_kettlemouth': 'KETTLEMOUTH',
      'crate-night:origin_lisle': 'LISLE',
      'crate-night:origin_gullrock': 'GULLROCK',
      'crate-night:origin_unmarked': 'no stencil',
    };
    for (let round = 1; round <= 5; round++) {
      await untilPhase(world, 'preview', round);
      const lots = auction.lots();
      expect(lots).toHaveLength(4);
      expect(lots.filter((l) => l.origin === 'crate-night:origin_unmarked').length).toBeLessThanOrEqual(1);
      for (const lot of lots) {
        const h = lot.hints;
        const rolls = h.size === 'small' ? 2 : 4;
        const items = [...lot.contents.values()].reduce((n, c) => n + c, 0);
        expect(items).toBeGreaterThanOrEqual(rolls);
        let kg = h.size === 'small' ? 4 : 9;
        let strongest = 5;
        for (const [item, n] of lot.contents) {
          const def = inventory.item(item)!;
          kg += (def.weight ?? 0) * n;
          const smell = def.tags.find((t) => t.startsWith('smell_'))!.slice(6);
          strongest = Math.min(strongest, SMELLS.indexOf(smell as (typeof SMELLS)[number]));
        }
        expect(h.weight).toBe(kg);
        // R35: a Damp Hold round hides the smell.
        const damp = auction.match()!.twist === 'crate-night:twist_damp_hold';
        expect(h.smell).toBe(damp ? 'damp' : SMELLS[strongest]);
        expect(h.stencil).toBe(stencils[lot.origin]);
        expect(h.opening).toBe(h.size === 'small' ? 10 : 20);
      }
      // The contents never change after the roll.
      const before = JSON.stringify(lots.map((l) => [...l.contents]));
      await world.advance({ seconds: 10 });
      expect(JSON.stringify(auction.lots().map((l) => [...l.contents]))).toBe(before);
      // Four plinth crates show their hints, and only their hints.
      const crates = players[0]!.entities().filter((e) => e.components['auction:crate'] !== undefined);
      expect(crates.map((c) => (c.components['auction:crate'] as { lot: number }).lot).sort()).toEqual([1, 2, 3, 4]);
    }
  }, 60_000);
}

scenario('R9: no client receives a lot\'s item ids before that lot\'s Reveal', async (t) => {
  const world = await t.startGame(game, { seed: 5 });
  const auction = world.server.modules.use('auction');
  const players = await Promise.all(['p1', 'p2', 'p3', 'p4', 'onlooker'].map((n) => world.bot(n, { history: 1_000_000 })));
  await startMatch(world, players.slice(0, 4));
  const read = players.map(() => 0);
  /** Items of revealed lots may legitimately be named afterwards. */
  const revealed = new Set<string>();
  let checked = 0;
  while (auction.match() !== null && auction.match()!.phase !== 'closing') {
    await world.advance({ ticks: 1 });
    const m = auction.match();
    if (m === null) break;
    const lots = auction.lots();
    if (m.phase === 'reveal' || m.phase === 'last_reveal') for (const [item] of lots[m.lot - 1]?.contents ?? []) revealed.add(item);
    const hidden = new Set<string>();
    for (const lot of lots) {
      const isOut = m.phase === 'reveal' || m.phase === 'last_reveal' ? lot.hints.lot <= m.lot : m.phase === 'sell_break' || m.phase === 'last_call' || lot.hints.lot < m.lot;
      if (!isOut) for (const [item] of lot.contents) if (!revealed.has(item)) hidden.add(item);
    }
    for (const [i, b] of players.entries()) {
      const fresh = b.received.slice(read[i]);
      read[i] = b.received.length;
      const text = JSON.stringify(fresh);
      for (const item of hidden) expect(text.includes(item), `${b.self().name} saw ${item} before its Reveal`).toBe(false);
      checked += fresh.length;
    }
  }
  expect(checked).toBeGreaterThan(100);
}, 120_000);
