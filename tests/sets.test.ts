import { readdirSync, readFileSync } from 'node:fs';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { game } from './support/game-copy.ts';
import { bots, startMatch } from './support/hall.ts';

const json = (file: string) => JSON.parse(readFileSync(`${game}/${file}`, 'utf8'));
const items = new Map<string, { value: number; tags: string[] }>();
for (const f of readdirSync(`${game}/content/items`)) for (const i of json(`content/items/${f}`) as { id: string; value: number; tags: string[] }[]) items.set(i.id, i);

test("R34: each set's items, items' value, bonus and payout match content.md", () => {
  const doc = readFileSync(`${game}/docs/content.md`, 'utf8');
  const rows = doc.split('\n').filter((l) => l.startsWith('| `crate-night:set_'));
  expect(rows).toHaveLength(4);
  for (const row of rows) {
    const [id, name, list, value, bonus, pays] = row.split('|').slice(1, 7).map((c) => c.trim());
    const short = id!.replaceAll('`', '').replace('crate-night:', '');
    const set = json(`content/set/${short}.json`) as { name: string; items: string[]; bonus: number };
    expect(set.name).toBe(name);
    expect(set.items).toEqual(list!.split(', ').map((i) => `crate-night:${i}`));
    const sum = set.items.reduce((n, i) => n + items.get(i.replace('crate-night:', ''))!.value, 0);
    expect(sum, short).toBe(Number(value));
    expect(set.bonus, short).toBe(Number(bonus));
    expect(sum + set.bonus, short).toBe(Number(pays));
  }
});

test('R34: every set item carries its set tag, and no other item carries one', () => {
  const tagOf = new Map<string, string>();
  for (const f of readdirSync(`${game}/content/set`)) for (const i of (json(`content/set/${f}`) as { items: string[] }).items) tagOf.set(i.replace('crate-night:', ''), f.replace('.json', ''));
  expect(tagOf.size).toBe(16);
  for (const [id, item] of items) {
    const tags = item.tags.filter((t) => t.startsWith('set_'));
    expect(tags, id).toEqual(tagOf.has(id) ? [tagOf.get(id)] : []);
  }
});

scenario("Oyelaran stands at the collector's table in every hall copy and says it is closed outside the selling phases", async (t) => {
  const world = await t.startGame(game, { seed: 3 });
  const players = await bots(world, 4);
  await startMatch(world, players);
  const p1 = players[0]!;
  const oyelaran = p1.find('Madame Ines Oyelaran');
  expect(oyelaran).toBeDefined();
  expect([oyelaran!.x, oyelaran!.y]).toEqual([2, 18]);
  expect(await p1.intent('auction:talk', { entity: oyelaran!.id })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  const closed = (json('content/lines/lines_oyelaran.json') as { lines: { cue?: string; text: string }[] }).lines.filter((l) => l.cue === 'closed').map((l) => l.text);
  const said = p1.heard().filter((l) => l.text.startsWith('Oyelaran:')).map((l) => l.text);
  expect(said).toHaveLength(1);
  expect(closed).toContain(said[0]);
}, 60_000);
