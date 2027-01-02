import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { countItems, type LineView, matchLine, tableLines } from '../modules/auction/guide.ts';
import { game } from './support/game-copy.ts';
import { bots, sign } from './support/hall.ts';

const table = (signed: string[], full = false) => ({ table: 'A', signed, full });
const none = { startsIn: null, fillsIn: null, me: 'ann' };

test('R1 to R4: the signing board says how to sign and what starts the match', () => {
  expect(tableLines(table([]), none)).toEqual(['Stand on a blue pad, on the left, to sign.', 'Starts with 4, or with 2 and the house.']);
  expect(tableLines({ ...table([]), table: 'B' }, none)[0]).toBe('Stand on an orange pad, on the right, to sign.');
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

const quiet: LineView = { phase: 'call', onPad: false, inLot: false, result: null, moreLots: true, inspected: false, cargo: 0, strongboxes: 0, atCounter: false, bid: null, closing: null, me: 'ann' };
const line = (v: Partial<LineView>) => matchLine({ ...quiet, ...v });

test('R15 to R17: the match line says how to get into a lot, that you are in, and that you are out', () => {
  expect(line({ phase: 'call' })).toContain('Press W');
  expect(line({ phase: 'call', onPad: true })).toContain('you are bidding');
  expect(line({ phase: 'clock', inLot: true, onPad: true })).toContain('You are in');
  // On the pad without being in the lot (stepped on after the Call): out all the same.
  expect(line({ phase: 'clock', onPad: true })).toContain('You are out');
});

test('R15, R22: a winner hears what the crate is worth, and that staying on the pad bids on the next lot', () => {
  const won = { mine: true, paid: 120, value: 153 };
  expect(line({ phase: 'reveal', onPad: true, result: won })).toBe('You won it for 120, and it is worth 153. Sell it at the break. Press S to step back, or you are in the next lot too.');
  expect(line({ phase: 'reveal', onPad: true, result: won, moreLots: false })).toBe('You won it for 120, and it is worth 153. Sell it at the break.');
  expect(line({ phase: 'reveal', result: { mine: false, paid: 120, value: 153 } })).toBe('');
});

test('R25, R36, R7: in a selling phase the match line sends a player with cargo to the counter', () => {
  expect(line({ phase: 'sell_break', cargo: 5 })).toBe("You hold 5 items. Walk east (right) to Penhallow's counter to sell.");
  expect(line({ phase: 'sell_break', cargo: 1, atCounter: true })).toBe('Press Sell for one, or Sell all for a stack.');
  expect(line({ phase: 'last_call', cargo: 1 })).toContain('counts for nothing');
  expect(line({ phase: 'sell_break', strongboxes: 1 })).toContain('double-click');
  expect(line({ phase: 'sell_break' })).toContain('Nothing to sell');
});

test('R25: worthless cargo is not counted as something to sell', () => {
  const worth: Record<string, number> = { gold_bar: 396, mouldy_dates: 0 };
  const bag = [{ item: 'gold_bar', count: 2 }, null, { item: 'mouldy_dates', count: 3 }];
  expect(countItems(bag, (item) => worth[item]! > 0)).toBe(2);
});

test('R29: the match line points to the bid panel, then shows the bid', () => {
  expect(line({ phase: 'sealed_bid' })).toContain('press B');
  expect(line({ phase: 'sealed_bid', bid: 75 })).toContain('Your bid is 75');
});

test('R7: at Closing the match line names the winner and where the player came', () => {
  const standings = [{ name: 'ann', coin: 267 }, { name: 'bram', coin: 203 }, { name: 'Nan Rook', coin: 612 }, { name: 'Old Pell', coin: 469 }];
  expect(line({ phase: 'closing', closing: { winners: ['Nan Rook'], standings } })).toBe('Nan Rook wins the night with 612 coin. You came 3rd with 267.');
  expect(line({ phase: 'closing', me: 'Nan Rook', closing: { winners: ['Nan Rook'], standings } })).toBe('You win the night with 612 coin!');
  const tied = standings.map((s) => ({ ...s, coin: 300 }));
  expect(line({ phase: 'closing', closing: { winners: ['bram', 'Old Pell'], standings: tied } })).toBe('bram and Old Pell share the night with 300 coin. You came 3rd with 300.');
});
