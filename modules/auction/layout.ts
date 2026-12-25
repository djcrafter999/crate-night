/** Where the clock board goes, so that the cards in the top left corner never cover it. Plain numbers, tested without a browser. */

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
