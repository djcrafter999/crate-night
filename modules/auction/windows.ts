import type { PanelHandle } from '@flagstone-engine/client';

/**
 * Escape closes the newest open window.
 *
 * ENGINE-GAP: https://github.com/djcrafter999/crate-night/issues/162. Remove when the engine's client closes its
 * windows on Escape. The game can only close its own windows and the shop: the bag and the Sound window have no
 * browser API for it.
 */
const newestLast: PanelHandle[] = [];

/** The same window, remembered in the order it was opened. */
export function closable(window: PanelHandle): PanelHandle {
  const open = (): void => {
    const at = newestLast.indexOf(window);
    if (at >= 0) newestLast.splice(at, 1);
    newestLast.push(window);
    window.open();
  };
  return {
    open,
    close: () => window.close(),
    toggle: () => (window.isOpen ? window.close() : open()),
    get isOpen() {
      return window.isOpen;
    },
    element: window.element,
  };
}

/** Closes the newest window that is still open; false when none is. */
export function closeNewest(): boolean {
  for (let window = newestLast.pop(); window !== undefined; window = newestLast.pop()) {
    if (!window.isOpen) continue;
    window.close();
    return true;
  }
  return false;
}
