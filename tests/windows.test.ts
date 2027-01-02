import { PanelHost, type PanelHandle } from '@flagstone-engine/client';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';

/** As much of a page as the engine's window host needs, without a browser. */
class FakeElement {
  id = '';
  className = '';
  textContent = '';
  hidden = false;
  tabIndex = 0;
  readonly style = { setProperty: (): void => {} };
  readonly dataset: Record<string, string> = {};
  readonly children: FakeElement[] = [];
  private readonly clicks: (() => void)[] = [];
  append(...children: FakeElement[]): void {
    this.children.push(...children);
  }
  addEventListener(_type: string, listener: () => void): void {
    this.clicks.push(listener);
  }
  setAttribute(): void {}
  contains(): boolean {
    return false;
  }
  focus(): void {}
  click(): void {
    for (const listener of this.clicks) listener();
  }
  getBoundingClientRect() {
    return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
  }
}

beforeAll(() => {
  vi.stubGlobal('document', { createElement: () => new FakeElement(), getElementById: () => null, head: new FakeElement(), activeElement: null });
  vi.stubGlobal('HTMLElement', FakeElement);
  vi.stubGlobal('MutationObserver', class { observe(): void {} disconnect(): void {} });
  vi.stubGlobal('getComputedStyle', () => ({ position: 'relative' }));
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} });
});
afterAll(() => vi.unstubAllGlobals());

/** The engine's window host with two of the game's windows, and the x of the second. Escape calls `closeNewest`. */
function windows(): { host: PanelHost; rules: PanelHandle; note: PanelHandle; closeNote: () => void } {
  const container = new FakeElement();
  const host = new PanelHost(container as unknown as HTMLElement);
  const rules = host.add({ id: 'auction:rules', title: 'The rules', position: 'center', mount: () => undefined });
  const note = host.add({ id: 'logbook:note', title: 'A crate note', position: 'center', mount: () => undefined });
  const all = (el: FakeElement): FakeElement[] => [el, ...el.children.flatMap(all)];
  const x = all(all(container).find((el) => el.dataset['panel'] === 'logbook:note')!).find((el) => el.textContent === 'x')!;
  return { host, rules, note, closeNote: () => x.click() };
}

test('Escape closes the newest open window first, one at a time', () => {
  const { host, rules, note } = windows();
  rules.open();
  note.open();
  rules.toggle();
  rules.toggle(); // opened again: now the newest
  expect(host.closeNewest()).toBe(true);
  expect([rules.isOpen, note.isOpen]).toEqual([false, true]);
  expect(host.closeNewest()).toBe(true);
  expect(note.isOpen).toBe(false);
  expect(host.closeNewest()).toBe(false);
});

test('Escape passes over a window that was closed with its x', () => {
  const { host, rules, note, closeNote } = windows();
  rules.open();
  note.open();
  closeNote();
  expect(note.isOpen).toBe(false);
  expect(host.closeNewest()).toBe(true);
  expect(rules.isOpen).toBe(false);
});
