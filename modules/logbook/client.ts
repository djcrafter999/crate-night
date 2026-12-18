import { defineClient } from '@flagstone-engine/client';
import { logbookModule, NoteFound } from './shared.ts';

const ACTS: Record<number, string> = { 1: 'Act 1: Unclaimed', 2: 'Act 2: False Stencils', 3: 'Act 3: Closing Time' };

/** The logbook's browser part: the note reader (R37). The Logbook panel arrives in M5. */
export const logbook = defineClient(logbookModule, (ctx) => {
  let note: { number: number | null; act: number | null; text: string } | null = null;
  const reader = ctx.panel({
    id: 'logbook:note',
    title: 'A crate note',
    position: 'center',
    mount(el) {
      el.style.cssText = 'max-width:440px;padding:4px 6px;background:#efe4c8;color:#2b2118;font-family:Georgia,serif;border-radius:4px';
      const head = document.createElement('div');
      head.style.cssText = 'font-weight:bold;font-size:15px;margin-bottom:2px';
      const sub = document.createElement('div');
      sub.style.cssText = 'font-size:11px;color:#6b5a44;margin-bottom:8px';
      const body = document.createElement('div');
      body.style.cssText = 'font-size:14px;line-height:1.45;white-space:pre-wrap';
      const foot = document.createElement('div');
      foot.style.cssText = 'font-size:11px;color:#6b5a44;margin-top:10px;font-style:italic';
      foot.textContent = 'Logged in your logbook. The page stays in the Customs House at Closing.';
      el.append(head, sub, body, foot);
      ctx.onFrame(() => {
        if (note === null) return;
        head.textContent = note.number === null ? 'A blank page' : `Crate note ${note.number} of 12`;
        sub.textContent = note.act === null ? '' : `Captain Ada Quill, ${ACTS[note.act] ?? `Act ${note.act}`}`;
        body.textContent = note.text;
      });
      return undefined;
    },
  });
  ctx.on(NoteFound, (n) => {
    note = n;
    reader.open();
  });
  return {};
});
