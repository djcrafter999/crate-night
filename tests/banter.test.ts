import { readdirSync, readFileSync } from 'node:fs';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { stencilWords } from '../modules/auction/reveal.ts';
import { game } from './support/game-copy.ts';
import { bots, startMatch, untilPhase } from './support/hall.ts';

const read = <T>(path: string): T => JSON.parse(readFileSync(`${game}/${path}`, 'utf8')) as T;

test('every banter set due by M5 has at least its listed number of lines (content.md)', () => {
  const doc = readFileSync(`${game}/docs/content.md`, 'utf8');
  const rows = [...doc.matchAll(/^\| `crate-night:(banter_\w+)` \| [^|]+ \| (\d+)[^|]* \| (M\d) \|$/gm)].map((r) => ({ id: r[1]!, lines: Number(r[2]), milestone: r[3]! }));
  const due = rows.filter((r) => ['M1', 'M2', 'M3', 'M4', 'M5'].includes(r.milestone));
  expect(due.map((r) => r.id).sort()).toEqual(readdirSync(`${game}/content/banter`).map((f) => f.replace('.json', '')).sort());
  for (const r of due) {
    const set = read<{ cue: string; lines: string[] }>(`content/banter/${r.id}.json`);
    expect(set.lines.length, r.id).toBeGreaterThanOrEqual(r.lines);
    expect(new Set(set.lines).size, `${r.id} repeats a line`).toBe(set.lines.length);
  }
  // Figures' line sets: Vole's 8 tips (or more), Harrow's 4 Last Lot lines and his parting line, Penhallow's three cues.
  const lines = (id: string) => read<{ lines: { cue?: string; text: string }[] }>(`content/lines/${id}.json`).lines;
  expect(lines('lines_vole_tips').length).toBeGreaterThanOrEqual(8);
  expect(lines('lines_harrow').filter((l) => l.cue === 'lastlot')).toHaveLength(4);
  expect(lines('lines_harrow').filter((l) => l.cue === 'parting')).toHaveLength(1);
  expect(new Set(lines('lines_penhallow').map((l) => l.cue))).toEqual(new Set(['greeting', 'big_sale', 'closed']));
});

test('banter fills every placeholder it uses', () => {
  const known: Record<string, string[]> = {
    call: ['lot', 'size', 'stencil', 'weight', 'smell', 'nose', 'opening'],
    preview: ['round'],
    twist: ['round', 'twist', 'line'],
    jackpot: ['winner', 'price', 'value', 'profit', 'loss'],
    closing: ['winner', 'coin'],
    closing_shared: ['winner', 'coin'],
    house_wins: ['winner', 'coin'],
    ledger: [],
  };
  for (const f of readdirSync(`${game}/content/banter`)) {
    const set = read<{ cue: string; lines: string[] }>(`content/banter/${f}`);
    const allowed = known[set.cue] ?? known.jackpot!;
    for (const line of set.lines)
      for (const [, key] of line.matchAll(/\{(\w+)\}/g)) expect(allowed, `${f}: {${key}} in "${line}"`).toContain(key!.toLowerCase());
  }
});

scenario('every call line names the lot\'s stencil, weight and smell', async (t) => {
  const world = await t.startGame(game, { seed: 8 });
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  let checked = 0;
  for (let round = 1; round <= 5; round++)
    for (let lot = 1; lot <= 4; lot++) {
      await untilPhase(world, 'call', round, lot);
      await world.advance({ ticks: 1 });
      const h = auction.lots()[lot - 1]!.hints;
      const call = players[0]!.heard().filter((l) => l.channel === 'system' && (l.text.startsWith(`Vole: Lot ${lot}`) || l.text.startsWith(`Vole: Here is lot ${lot}`))).at(-1)!.text;
      expect(call.toLowerCase(), call).toContain(stencilWords(h.stencil).toLowerCase());
      expect(call, call).toContain(String(h.weight));
      expect(call.toLowerCase(), call).toContain(h.smell === 'none' ? 'nothing' : h.smell);
      checked++;
    }
  expect(checked).toBe(20);
}, 60_000);
