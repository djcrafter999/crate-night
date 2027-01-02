import { expect, test } from 'vitest';
import { BOOTH_X } from '../map-scripts/hall.ts';
import { BOARD_FRAME, boardPlace, GAP, lotsHeight, notePlace, TAG_LIFT, tagLifted } from '../modules/auction/layout.ts';
import { GOLD, INK, LOGIN_BUTTON, LOSS, MUTED, PAPER, PROFIT, TWIST } from '../modules/auction/theme.ts';

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string): number => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
};

test('every text colour on the paper cards has a contrast of 4.5 to 1 or more', () => {
  for (const [name, colour] of Object.entries({ INK, GOLD, PROFIT, LOSS, MUTED, TWIST, LOGIN_BUTTON })) expect(contrast(colour, PAPER), name).toBeGreaterThanOrEqual(4.5);
  for (const [name, colour] of Object.entries({ LOGIN_BUTTON, LOSS })) expect(contrast('#ffffff', colour), `white on ${name}`).toBeGreaterThanOrEqual(4.5);
});

test('the clock board is in the middle of a wide window and never under the cards in the corner', () => {
  const corner = { right: 288, bottom: 146 };
  expect(boardPlace(1280, corner)).toEqual({ left: null, top: GAP, text: 330 });
  expect(boardPlace(844, null).left).toBeNull();
  // Beside the standings, narrower if it has to be, and inside the window.
  for (const width of [640, 820, 844, 940]) {
    const at = boardPlace(width, corner);
    expect(at.left, `${width}`).toBe(corner.right + GAP);
    expect(at.left! + at.text + BOARD_FRAME, `${width}`).toBeLessThanOrEqual(width - GAP);
  }
  // No room beside them: below.
  expect(boardPlace(390, corner)).toEqual({ left: null, top: corner.bottom + GAP, text: 330 });
  expect(boardPlace(320, corner).text).toBe(320 - 2 * GAP - BOARD_FRAME);
});

test('#170: a found note fits between the clock board and the lot board in a small window', () => {
  const clock = { left: 296, right: 652, top: 8, bottom: 84 };
  const lots = { left: 553, right: 845, top: 262, bottom: 452 };
  expect(notePlace(480, 511, clock, lots)).toEqual({ top: 92, height: 162 });
  // A wide window: beside the clock board, above the lot board.
  expect(notePlace(720, 938, { ...clock, left: 462, right: 818 }, { ...lots, left: 980, right: 1272, top: 500 })).toEqual({ top: GAP, height: 484 });
  // No boards, or hardly any room: never lower than a few lines.
  expect(notePlace(720, 938, null, null)).toEqual({ top: GAP, height: 704 });
  expect(notePlace(390, 502, clock, { ...lots, top: 172 }).height).toBe(120);
});

test('#170: the lot board gives its height to the windows above it, and goes when no line fits', () => {
  expect(lotsHeight(720, [])).toBe(684);
  expect(lotsHeight(720, [304])).toBe(374);
  expect(lotsHeight(480, [304])).toBe(134);
  expect(lotsHeight(390, [304])).toBe(44);
  // Below the clock board, where that is in the same columns.
  expect(lotsHeight(720, [304], 84)).toBe(290);
  expect(lotsHeight(480, [304], 84)).toBe(50);
  expect(lotsHeight(480, [304], 110)).toBe(0);
  expect(lotsHeight(360, [304])).toBe(0);
});

test('#150: no two names side by side in the hall are on one line, the longest ones too', () => {
  const lifted = (x: number, y: number) => tagLifted({ x, y });
  // Booths are 2 tiles apart; on their pad and behind it.
  for (const y of [9, 10]) expect(BOOTH_X.map((x) => lifted(x, y))).toEqual([false, true, false, true, false, true, false, true]);
  // The next name on the same line is 4 tiles away: 16 letters at 12 px, 0.61 em each, in a window with the smallest zoom.
  expect(4 * 32).toBeGreaterThan(16 * 12 * 0.61);
  expect(TAG_LIFT).toBeGreaterThanOrEqual(12 + 3);
  // Vole beside the lot on the stage.
  expect(lifted(18, 7)).toBe(true);
  expect(lifted(21, 7)).toBe(false);
  // Anywhere else names stay where they are.
  for (const [x, y] of [[13, 9], [15, 9], [30, 9], [16, 16], [16, 8]] as const) expect(lifted(x, y), `${x}, ${y}`).toBe(false);
});
