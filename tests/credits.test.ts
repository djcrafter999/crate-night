import { readFileSync } from 'node:fs';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';

/** CREDITS.md's table: what, files, source, license. */
function creditRows(): { what: string; source: string; license: string }[] {
  return readFileSync(`${game}/CREDITS.md`, 'utf8')
    .split('\n')
    .filter((l) => l.startsWith('| ') && !l.startsWith('| What'))
    .map((l) => l.slice(1, -1).split('|').map((c) => c.trim()))
    .map(([what, , source, license]) => ({ what: what!, source: source!.replaceAll('`', ''), license: license! }));
}

scenario('#65: the credits panel lists every source in CREDITS.md with its license', async (t) => {
  // The game boots with the credits lines (validated as auction `lines` content).
  await t.startGame(game, { seed: 1 });
  const rows = creditRows();
  expect(rows.length).toBeGreaterThan(0);
  // What the browser's credits panel shows, a paragraph per line: cue in gold, then the rest of the text.
  const credits = JSON.parse(readFileSync(`${game}/content/lines/lines_credits.json`, 'utf8')) as { lines: { cue?: string; text: string }[] };
  expect(credits!.lines.map((l) => l.cue)).toEqual(rows.map((r) => r.what));
  for (const [i, r] of rows.entries()) expect(credits!.lines[i]!.text).toBe(`${r.what}: ${r.source}. License: ${r.license}.`);
});
