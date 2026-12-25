/** Where the boards and the found note go, so that they stay clear of each other in small or zoomed-in windows. Plain numbers, tested without a browser. */

/** The space between boards, and to the window's edge, in px. */
export const GAP = 8;
/** The clock board's text width at most, and its frame and padding on both sides. */
export const BOARD_TEXT = 330;
export const BOARD_FRAME = 26;
/** Narrower than this the clock board's text is hard to read. */
const BOARD_TEXT_MIN = 260;

export interface BoardPlace {
  /** The board's left edge, or null for the middle of the window. */
  readonly left: number | null;
  readonly top: number;
  /** The most its text may take. */
  readonly text: number;
}

/**
 * The clock board stands in the middle at the top. Where the corner's cards (their right and bottom edge) reach it, it moves
 * right just past them; where that leaves too little room, it goes below them.
 */
export function boardPlace(windowWidth: number, corner: { readonly right: number; readonly bottom: number } | null): BoardPlace {
  const text = Math.min(BOARD_TEXT, windowWidth - 2 * GAP - BOARD_FRAME);
  const middle = { left: null, top: GAP, text };
  if (corner === null) return middle;
  const left = corner.right + GAP;
  if ((windowWidth - text - BOARD_FRAME) / 2 >= left) return middle;
  const beside = Math.min(BOARD_TEXT, windowWidth - GAP - left - BOARD_FRAME);
  return beside >= BOARD_TEXT_MIN ? { left, top: GAP, text: beside } : { left: null, top: corner.bottom + GAP, text };
}

/** Under this width the clock board and a note at the left do not fit side by side, so a found note always opens at the right. */
export const NARROW = 1040;
/** A found note is never lower than this: about four lines, and it scrolls. */
const NOTE_MIN = 120;
interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** A found note at the right, from its left edge: below the clock board and above the lot board where they are in the same columns. `height` is for the whole window. */
export function notePlace(windowHeight: number, left: number, clock: Box | null, lots: Box | null): { readonly top: number; readonly height: number } {
  const top = clock !== null && clock.right + GAP > left ? clock.bottom + GAP : GAP;
  const end = lots !== null && lots.right > left ? lots.top - GAP : windowHeight - GAP;
  return { top, height: Math.max(NOTE_MIN, end - top) };
}

/** The bottom right dock's distance from the window's edge, and the space between its windows (the engine's). */
const DOCK_BOTTOM = 28;
const DOCK_GAP = 6;
/** Less than this shows no whole line of the lot board. */
const LOTS_MIN = 40;
/** How high the lot board may be with these windows open above it (the bag, a card), or 0 when there is no room for it. `top` is the bottom of the clock board where that is in the same columns. */
export function lotsHeight(windowHeight: number, others: readonly number[], top = 0): number {
  const room = windowHeight - DOCK_BOTTOM - GAP - top - others.reduce((n, h) => n + h + DOCK_GAP, 0);
  return room < LOTS_MIN ? 0 : room;
}
