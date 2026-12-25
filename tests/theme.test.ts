import { expect, test } from 'vitest';
import { BOARD_FRAME, boardPlace, GAP } from '../modules/auction/layout.ts';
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
