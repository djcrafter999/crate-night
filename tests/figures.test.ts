import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';

scenario('clicking Vole twice gives two different tips, to that player only', async (t) => {
  const world = await t.startGame(game);
  const [alice, bob] = await world.bots('alice', 'bob');
  if (alice === undefined || bob === undefined) throw new Error('no bots');
  const vole = alice.find('Augustin Vole');
  expect(vole).toBeDefined();
  expect(alice.find('Gus Penhallow')).toBeDefined();
  const tips = () => alice.heard().filter((l) => l.channel === 'system' && l.text.startsWith('Vole:'));
  expect(await alice.intent('auction:talk', { entity: vole?.id })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  expect(await alice.intent('auction:talk', { entity: vole?.id })).toEqual({ ok: true });
  await world.advance({ ticks: 2 });
  const heard = tips().map((l) => l.text);
  expect(heard).toHaveLength(2);
  expect(heard[0]).not.toBe(heard[1]);
  expect(bob.heard().filter((l) => l.text.startsWith('Vole:'))).toEqual([]);
});

scenario('clicking something that is not a figure is refused', async (t) => {
  const world = await t.startGame(game);
  const [alice, bob] = await world.bots('alice', 'bob');
  if (alice === undefined || bob === undefined) throw new Error('no bots');
  expect(await alice.intent('auction:talk', { entity: bob.self().id })).toEqual({ ok: false, code: 'not_a_figure' });
});
