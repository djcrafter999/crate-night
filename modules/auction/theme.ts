/**
 * The interface theme (docs/art-and-audio.md, Style): auction-house paper.
 * Cream cards with dark serif headings and ink numbers; the clock board is
 * a brass frame with a large numeral display; profit in green, loss in red,
 * jackpot in gold. Shared by the auction and logbook panels.
 */
export const INK = '#2b2118';
export const PAPER = '#efe4c8';
export const PAPER_EDGE = '#8a6a3a';
// Text on the paper has a contrast of 4.5 to 1 or more (tests/theme.test.ts).
export const GOLD = '#855500';
export const PROFIT = '#25702a';
export const LOSS = '#b3261e';
export const MUTED = '#6a5c4a';
export const TWIST = '#a0306a';
/** Light brass, for text on the clock board. */
export const BRASS_LIGHT = '#ecd27c';
export const SERIF = 'Georgia, "Times New Roman", serif';
export const NUMERALS = '"Courier New", ui-monospace, monospace';

/** A paper card (HUD panels). */
export const CARD = `background:${PAPER};color:${INK};border:1px solid ${PAPER_EDGE};border-radius:4px;padding:6px 10px;box-shadow:0 2px 8px rgba(0,0,0,.5);font-family:${SERIF}`;
/** The clock board: dark wood in a brass frame, its numbers lamp-lit. */
export const BRASS = `background:linear-gradient(#3e2c1c,#24180e);color:#f3e6c8;border:3px solid #c9a042;border-radius:6px;box-shadow:0 2px 10px rgba(0,0,0,.6),inset 0 0 0 1px #8a6a22;font-family:${SERIF}`;
export const BRASS_NUMERAL = `font-family:${NUMERALS};font-weight:bold;color:#ffd35c;text-shadow:0 0 6px rgba(255,200,80,.5)`;

/** The login and character screens' colours, through the engine's own `--tw-ui-*` variables. */
export const LOGIN_BUTTON = '#6b4a1e';
/** The login and character screens get the paper look; called when the page loads, before they are drawn. */
export function installLoginTheme(): void {
  const id = 'crate-night-login-theme';
  if (typeof document === 'undefined' || document.getElementById(id) !== null) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = `#app .tw-ui { --tw-ui-bg: ${PAPER}; --tw-ui-fg: ${INK}; --tw-ui-accent: ${LOGIN_BUTTON}; --tw-ui-danger: ${LOSS}; --tw-ui-font: 14px ${SERIF}; }`;
  document.head.append(style);
}

/** The windows (titled panels) of these modules get the paper look too; called once by each module's browser part. */
export function installTheme(prefixes: readonly string[]): void {
  const id = 'crate-night-theme';
  if (typeof document === 'undefined' || document.getElementById(id) !== null) return;
  const sel = (suffix: string) => prefixes.map((p) => `[data-panel^="${p}:"]${suffix}`).join(',');
  const style = document.createElement('style');
  style.id = id;
  style.textContent = `
${sel('.tw-window')} { background: ${PAPER}; color: ${INK}; border: 1px solid ${PAPER_EDGE}; box-shadow: 0 3px 12px rgba(0,0,0,.55); font-family: ${SERIF}; }
${sel(' .tw-window-title')}, ${sel('.tw-window .tw-window-title')} { background: #3a2a1c; color: #f3e6c8; font-family: ${SERIF}; letter-spacing: .02em; }
${sel(' button')} { font-family: ${SERIF}; background: #f8f0dc; color: ${INK}; border: 1px solid ${PAPER_EDGE}; border-radius: 3px; padding: 1px 8px; cursor: pointer; }
${sel(' button:hover')} { background: #fff8e6; }
${sel(' .tw-window-title button')} { background: none; border: none; color: #f3e6c8; padding: 0; }
${sel(' input')} { font-family: ${NUMERALS}; font-size: 14px; border: 1px solid ${PAPER_EDGE}; background: #fffaf0; color: ${INK}; }
`;
  document.head.append(style);
}
