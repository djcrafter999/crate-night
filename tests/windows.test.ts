import type { PanelHandle } from '@flagstone-engine/client';
import { expect, test } from 'vitest';
import { closable, closeNewest } from '../modules/auction/windows.ts';

/** A window without a browser. */
function fakeWindow(): PanelHandle {
  let shown = false;
  return {
    open: () => void (shown = true),
    close: () => void (shown = false),
    toggle: () => void (shown = !shown),
    get isOpen() {
      return shown;
    },
    element: {} as HTMLElement,
  };
}

test('Escape closes the newest open window first, one at a time', () => {
  const rules = closable(fakeWindow());
  const note = closable(fakeWindow());
  rules.open();
  note.open();
  rules.toggle();
  rules.toggle(); // opened again: now the newest
  expect(closeNewest()).toBe(true);
  expect([rules.isOpen, note.isOpen]).toEqual([false, true]);
  expect(closeNewest()).toBe(true);
  expect(note.isOpen).toBe(false);
  expect(closeNewest()).toBe(false);
});

test('Escape passes over a window that was closed with its x', () => {
  const inner = fakeWindow();
  const note = closable(inner);
  const rules = closable(fakeWindow());
  rules.open();
  note.open();
  inner.close();
  expect(closeNewest()).toBe(true);
  expect(rules.isOpen).toBe(false);
});
