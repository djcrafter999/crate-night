import { defineClient, type PanelHandle, type PanelPosition } from '@flagstone-engine/client';
import { GOLD, installTheme, MUTED } from '../auction/theme.ts';
import { GAP, NARROW, notePlace } from '../auction/layout.ts';
import { closable } from '../auction/windows.ts';
import { type LogbookView, LogbookEvent, logbookModule, NoteFound, OpenIntent } from './shared.ts';

const ACTS: Record<number, string> = { 1: 'Act 1: Unclaimed', 2: 'Act 2: False Stencils', 3: 'Act 3: Closing Time' };

/** The notice board on the quay (map-scripts/quay.ts): it opens the Logbook panel. */
const QUAY = 'crate-night:quay';
const NOTICE_BOARD = { x: 20, y: 4 };
const HALL = 'crate-night:hall';
/** The middle of the hall's stage (map-scripts/hall.ts): a note found in a match opens on the side away from it. */
const STAGE_X = 21;
/** A window's title bar, with the space around the text under it. */
const TITLE_BAR = 38;

/** The logbook's browser part: the note reader (R37) and the Logbook panel (R38). */
export const logbook = defineClient(logbookModule, (ctx) => {
  installTheme(['auction', 'logbook']);
  let note: { number: number | null; act: number | null; text: string } | null = null;
  const boxOf = (id: string): DOMRect | null => {
    const box = document.querySelector(`[data-panel="${id}"]`)?.getBoundingClientRect();
    return box === undefined || box.width === 0 ? null : box;
  };
  const noteReader = (id: string, position: PanelPosition, maxWidth: number): PanelHandle => closable(ctx.panel({
    id,
    title: 'A crate note',
    position,
    mount(el) {
      el.style.cssText = `max-width:min(${maxWidth}px, calc(${position === 'center' ? '100vw - 40px' : '50vw - 40px'}));box-sizing:border-box;overflow-y:auto;padding:4px 6px;background:#efe4c8;color:#2b2118;font-family:Georgia,serif;border-radius:4px`;
      const head = document.createElement('div');
      head.style.cssText = 'font-weight:bold;font-size:15px;margin-bottom:2px';
      const sub = document.createElement('div');
      sub.style.cssText = 'font-size:12px;color:#6b5a44;margin-bottom:8px';
      const body = document.createElement('div');
      body.style.cssText = 'font-size:14px;line-height:1.45;white-space:pre-wrap';
      const foot = document.createElement('div');
      foot.style.cssText = 'font-size:12px;color:#6b5a44;margin-top:10px;font-style:italic';
      foot.textContent = 'Logged: press L to read it again any time. The page stays in the Customs House at Closing.';
      el.append(head, sub, body, foot);
      ctx.onFrame(() => {
        if (note === null) return;
        head.textContent = note.number === null ? 'A blank page' : `Crate note ${note.number} of 12`;
        sub.textContent = note.act === null ? '' : `Captain Ada Quill, ${ACTS[note.act] ?? `Act ${note.act}`}`;
        body.textContent = note.text;
        // At the right, a small window puts the clock board and the lot board in the note's way: it fits between them, and scrolls.
        const outer = el.parentElement;
        if (position !== 'top-right' || outer === null || outer.hidden) return;
        const at = notePlace(window.innerHeight, outer.getBoundingClientRect().left, boxOf('auction:clock'), boxOf('auction:lots'));
        outer.style.marginTop = `${at.top - GAP}px`;
        el.style.maxHeight = `${at.height - TITLE_BAR}px`;
      });
      return undefined;
    },
  }));
  // Read from the Logbook, a note is in the middle. Found in a match, it opens at the side (#164): in the middle it
  // covered the player while the time to sell ran out.
  const reader = noteReader('logbook:note', 'center', 440);
  const found = { left: noteReader('logbook:note-left', 'top-left', 320), right: noteReader('logbook:note-right', 'top-right', 320) };
  const read = (n: NonNullable<typeof note>, window: PanelHandle): void => {
    note = n;
    for (const other of [reader, found.left, found.right]) if (other !== window) other.close();
    window.open();
  };
  ctx.on(NoteFound, (n) => {
    const me = ctx.self();
    const at = me === null ? undefined : ctx.where(me);
    if (ctx.map()?.id !== HALL || at === undefined) read(n, reader);
    else read(n, at.x < STAGE_X && window.innerWidth >= NARROW ? found.left : found.right);
  });

  // The Logbook panel: the record, sets sold and the notes found, each re-readable in the note reader.
  let view: LogbookView | null = null;
  let drawn: LogbookView | null = null;
  const panel = closable(ctx.panel({
    id: 'logbook:panel',
    title: 'Logbook',
    position: 'center',
    mount(el) {
      el.style.cssText = 'width:min(560px, calc(100vw - 40px));max-height:calc(100vh - 80px);overflow:auto;line-height:1.4';
      ctx.onFrame(() => {
        if (view === null || view === drawn) return;
        drawn = view;
        el.replaceChildren(...logbookRows(view, (n) => read(n, reader)));
      });
      return undefined;
    },
  }));
  ctx.on(LogbookEvent, (v) => {
    view = v;
    panel.open();
  });
  const open = (): void => void ctx.send(OpenIntent, {});
  ctx.onTileClick((tile, button) => {
    if (button !== 'primary' || ctx.map()?.id !== QUAY || tile.x !== NOTICE_BOARD.x || tile.y !== NOTICE_BOARD.y) return false;
    open();
    return true;
  });
  ctx.bind('KeyL', 'Your logbook', () => (panel.isOpen ? panel.close() : open()));
  return {};
});

/** The panel's rows for one view. */
function logbookRows(v: LogbookView, read: (n: { number: number; act: number; text: string }) => void): HTMLElement[] {
  const r = v.record;
  const row = (text: string, css = ''): HTMLElement => {
    const d = document.createElement('div');
    d.style.cssText = css;
    d.textContent = text;
    return d;
  };
  const head = (text: string): HTMLElement => row(text, `font-weight:bold;color:${GOLD};margin-top:10px`);
  const header: HTMLElement[] = [row(`${v.name}'s logbook`, 'font-size:16px;font-weight:bold;margin-bottom:6px')];
  if (r.title !== null) header.push(row(r.title, `font-style:italic;color:${MUTED};margin-top:-4px;margin-bottom:6px`));
  if (r.matches === 0) header.push(row('New here? Press R for the rules card, or ask Minnow by the board.', `color:${GOLD};margin-bottom:6px`));
  const out: HTMLElement[] = [];
  out.push(
    row(`Matches played: ${r.matches}`),
    row(`Wins: ${r.wins}`),
    row(`Best night: ${r.matches === 0 ? 'none yet' : `${r.bestNight} coin`}`),
    row(`Best single lot: ${r.bestLot === null ? 'none yet' : `${r.bestLot >= 0 ? '+' : ''}${r.bestLot} coin`}`),
    head('Sets sold'),
  );
  if (v.sets.length === 0) out.push(row('None yet. Oyelaran buys complete sets in the Sell breaks.', `color:${MUTED}`));
  for (const s of v.sets) out.push(row(`${s.name}${s.times > 1 ? ` x${s.times}` : ''}`));
  out.push(head('Titles'));
  if (v.titles.length === 0) out.push(row('None yet: Regular (5 matches), Sharp Eye (+200 on one lot), Collector (all 4 sets), Archivist (all 12 notes), Auctioneer\'s Favourite (10 wins).', `color:${MUTED}`));
  for (const t of v.titles) out.push(row(`${t}${t === r.title ? ' (shown)' : ''}`));
  if (v.titles.length > 0) out.push(row('Show one in standings with /logbook-title <name>.', `font-size:12px;color:${MUTED}`));
  out.push(head(`Crate notes: ${v.notes.length} of 12`));
  if (v.notes.length === 0) out.push(row('None yet. Some Quiet Crates hold a folded page.', `color:${MUTED}`));
  const list = document.createElement('div');
  list.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin-top:4px';
  for (const n of [...v.notes].sort((a, b) => a.number - b.number)) {
    const b = document.createElement('button');
    b.textContent = `Note ${n.number}`;
    b.title = 'Read it again';
    b.addEventListener('click', () => read(n));
    list.append(b);
  }
  if (v.notes.length > 0) out.push(list);
  if (r.ledgerRead) out.push(row("The Marigold's ledger: read.", 'margin-top:8px;font-style:italic'));
  const board: HTMLElement[] = [head('Best nights on the quay')];
  if (v.best.length === 0) board.push(row('No night closed yet. The first one goes up here.', `color:${MUTED}`));
  v.best.forEach((b, i) => board.push(row(`${i + 1}. ${b.name}: ${b.coin} coin (match ${b.match})`, b.name === v.name ? `color:${GOLD};font-weight:bold` : '')));
  // Two columns: the character's logbook on the left, the quay's board on the right.
  const columns = document.createElement('div');
  columns.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:0 20px';
  const left = document.createElement('div');
  left.append(...out);
  const right = document.createElement('div');
  right.append(...board);
  columns.append(left, right);
  return [...header, columns, row('L opens this logbook; R opens the rules card.', `margin-top:10px;font-size:12px;color:${MUTED}`)];
}
