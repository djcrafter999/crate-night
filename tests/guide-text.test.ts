import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { tableLines } from '../modules/auction/guide.ts';
import { game } from './support/game-copy.ts';
import { bots, sign } from './support/hall.ts';

const table = (signed: string[], full = false) => ({ table: 'A', signed, full });
const none = { startsIn: null, fillsIn: null, me: 'ann' };

test('R1 to R4: the signing board says how to sign and what starts the match', () => {
  expect(tableLines(table([]), none)).toEqual(['Stand on a blue pad to sign.', 'Starts with 4, or with 2 and the house.']);
  expect(tableLines({ ...table([]), table: 'B' }, none)[0]).toBe('Stand on an orange pad to sign.');
  expect(tableLines(table(['ann']), none)).toEqual(['ann (you)', 'One more player is enough: the house fills the rest.']);
  expect(tableLines(table(['ann', 'bram']), { ...none, fillsIn: 42 })[1]).toBe('Starts at 4. The house fills the seats in 42 s.');
  expect(tableLines(table(['ann', 'bram']), { ...none, startsIn: 9 })[1]).toBe('Match starts in 9 s: stay on your pad');
  expect(tableLines(table(['cole', 'bram']), { ...none, startsIn: 9 })[1]).toBe('Match starts in 9 s');
  expect(tableLines(table(['ann', 'bram'], true), { ...none, startsIn: 0 })[1]).toBe('The hall is full: next table in a moment.');
});

scenario('R3: with two signed the table tells everyone when the house fills it, until it does', async (t) => {
  const world = await t.startGame(game);
  const players = await bots(world, 2);
  const shown = () => players[0]!.events().filter((e) => e.name === 'auction:table' && (e.data as { table: string }).table === 'A').at(-1)?.data as { fillsAt: number | null; startsAt: number | null };
  await sign(players[0]!, 0, world);
  await world.advance({ ticks: 1 });
  expect(shown().fillsAt).toBeNull();
  await sign(players[1]!, 1, world);
  await world.advance({ ticks: 1 });
  const fillsAt = shown().fillsAt!;
  expect(Math.abs(fillsAt - world.tick - 60 * 20)).toBeLessThanOrEqual(1);
  await world.advance({ ticks: fillsAt - world.tick + 1 });
  expect(shown().fillsAt).toBeNull();
  expect(shown().startsAt).not.toBeNull();
});
