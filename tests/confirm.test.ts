import { expect, test } from 'vitest';
import { CONFIRM_PAUSE_MS, confirmButton } from '../modules/auction/confirm.ts';

/** A stand-in for the Leave button: `clickAt` clicks it at a time in milliseconds. */
function leaveButton() {
  let listener: (e: { timeStamp: number }) => void = () => {};
  let left = 0;
  const button = { textContent: null as string | null, addEventListener: (_: 'click', l: typeof listener) => void (listener = l) };
  confirmButton(button, { label: 'Leave the match', again: 'Click again to leave', confirmed: () => void left++ });
  return { button, clickAt: (timeStamp: number) => listener({ timeStamp }), left: () => left };
}

test('R31: a double click on the Leave button asks again and does not leave', () => {
  const { button, clickAt, left } = leaveButton();
  expect(button.textContent).toBe('Leave the match');
  clickAt(1000);
  clickAt(1150);
  expect(left()).toBe(0);
  expect(button.textContent).toBe('Click again to leave');
});

test('R31: a burst of clicks never leaves, however long it lasts', () => {
  const { clickAt, left } = leaveButton();
  for (let at = 1000; at <= 3000; at += 200) clickAt(at);
  expect(left()).toBe(0);
});

test('R31: a second click after the pause leaves once, and the button starts over', () => {
  const { button, clickAt, left } = leaveButton();
  clickAt(1000);
  clickAt(1000 + CONFIRM_PAUSE_MS - 1);
  expect(left()).toBe(0);
  clickAt(1000 + 2 * CONFIRM_PAUSE_MS);
  expect(left()).toBe(1);
  expect(button.textContent).toBe('Leave the match');
  clickAt(1000 + 3 * CONFIRM_PAUSE_MS);
  expect(left()).toBe(1);
  expect(button.textContent).toBe('Click again to leave');
});
