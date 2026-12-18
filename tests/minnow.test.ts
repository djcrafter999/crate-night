import { readFileSync } from 'node:fs';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { game } from './support/game-copy.ts';

const read = (file: string) => JSON.parse(readFileSync(`${game}/${file}`, 'utf8')) as { inOrder?: boolean; lines: { text: string; cue?: string }[] };

scenario('clicking Minnow five times gives the five tips in order, then starts again', async (t) => {
  const world = await t.startGame(game);
  const [ann, bob] = await world.bots('ann', 'bob');
  if (ann === undefined || bob === undefined) throw new Error('no bots');
  world.command('teleport ann 18 7 0 crate-night:quay');
  world.command('teleport bob 17 7 0 crate-night:quay');
  await world.advance({ ticks: 3 });
  const minnow = ann.find('Minnow');
  expect(minnow).toBeDefined();
  for (let i = 0; i < 6; i++) {
    expect(await ann.intent('auction:talk', { entity: minnow?.id })).toEqual({ ok: true });
    await world.advance({ ticks: 2 });
  }
  const tips = read('content/lines/lines_minnow.json').lines.map((l) => l.text);
  expect(tips).toHaveLength(5);
  const heard = ann.heard().filter((l) => l.channel === 'system' && l.text.startsWith('Minnow:')).map((l) => l.text);
  expect(heard).toEqual([...tips, tips[0]]);
  // Only the player who asked hears it; another player starts at the first tip too.
  expect(bob.heard().filter((l) => l.text.startsWith('Minnow:'))).toEqual([]);
  expect(await bob.intent('auction:talk', { entity: minnow?.id })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(bob.heard().filter((l) => l.text.startsWith('Minnow:')).map((l) => l.text)).toEqual([tips[0]]);
});

test('the rules card has the five lines of design.md', () => {
  const card = read('content/lines/lines_rules_card.json').lines;
  expect(card.map((l) => l.cue)).toEqual(['sign', 'read', 'bid', 'sell', 'win']);
  const design = readFileSync(`${game}/docs/design.md`, 'utf8');
  for (const l of card) expect(design, l.text).toContain(`> ${l.text}`);
});
