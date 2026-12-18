import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { gameWith } from './support/game-copy.ts';
import { bots, startMatch, untilPhase } from './support/hall.ts';

/** Five short rounds of one lot each and no Last Lot pause worth waiting for. */
const FIVE_QUICK = gameWith(
  '{ lotsPerRound: 1, gatheringMs: 50, previewMs: 50, callMs: 50, revealMs: 50, sellBreakMs: 50, lastPreviewMs: 50, sealedBidMs: 50, lastRevealMs: 50, lastCallMs: 50, closingMs: 50 }',
);

scenario('R35: over 200 seeded matches, rounds 1 and 2 never have a twist, rounds 3 to 5 always do, and no match repeats one', async (t) => {
  const world = await t.startGame(FIVE_QUICK, { seed: 9 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  const seen = new Map<string, number>();
  for (let n = 0; n < 200; n++) {
    await startMatch(world, players);
    const twists = new Map<number, string | null>();
    const key = auction.matches().at(-1)!.key;
    for (let i = 0; i < 20_000; i++) {
      const m = auction.match(key);
      if (m === null || m.phase === 'closing') break;
      if (m.phase === 'preview' && !twists.has(m.round)) twists.set(m.round, m.twist);
      await world.advance({ ticks: 1 });
    }
    expect([...twists.keys()], `match ${n}`).toEqual([1, 2, 3, 4, 5]);
    expect(twists.get(1)).toBeNull();
    expect(twists.get(2)).toBeNull();
    const late = [3, 4, 5].map((r) => twists.get(r));
    for (const t of late) expect(t, `match ${n}`).toMatch(/^crate-night:twist_/);
    expect(new Set(late).size, `match ${n}`).toBe(3);
    for (const t of late) seen.set(t!, (seen.get(t!) ?? 0) + 1);
    // Back on the quay for the next match.
    for (let i = 0; i < 2000 && auction.match(key) !== null; i++) await world.advance({ ticks: 1 });
    await world.advance({ ticks: 3 });
  }
  // Every twist turns up, roughly three times in four matches each.
  expect([...seen.keys()].sort()).toEqual(['crate-night:twist_customs_duty', 'crate-night:twist_damp_hold', 'crate-night:twist_fast_clock', 'crate-night:twist_open_lid']);
  for (const [id, count] of seen) expect(count, id).toBeGreaterThan(120);
}, 600_000);

scenario('R35: Vole names the twist at the Preview and every phase of the round carries it', async (t) => {
  const world = await t.startGame(FIVE_QUICK, { seed: 4 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await untilPhase(world, 'preview', 3);
  const twist = auction.match()!.twist!;
  const name = { 'crate-night:twist_fast_clock': 'Fast Clock', 'crate-night:twist_open_lid': 'Open Lid', 'crate-night:twist_damp_hold': 'Damp Hold', 'crate-night:twist_customs_duty': 'Customs Duty' }[twist]!;
  const p1 = players[0]!;
  const said = p1.heard().filter((l) => l.channel === 'system' && l.text.startsWith('Vole:')).map((l) => l.text);
  expect(said.filter((l) => l.includes(name))).toHaveLength(1);
  const phases = p1.events().filter((e) => e.name === 'auction:phase').map((e) => e.data as { round: number; twist: string | null });
  expect(phases.filter((p) => p.round < 3).every((p) => p.twist === null)).toBe(true);
  expect(phases.filter((p) => p.round === 3).every((p) => p.twist === name)).toBe(true);
  // The Last Lot has none.
  await untilPhase(world, 'last_preview');
  await world.advance({ ticks: 1 });
  expect((p1.events().filter((e) => e.name === 'auction:phase').at(-1)!.data as { twist: string | null }).twist).toBeNull();
}, 120_000);
