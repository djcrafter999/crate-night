import { defineClient } from '@flagstone-engine/client';
import { auctionModule, FigureTag, TableEvent, TalkIntent } from './shared.ts';

const TICK_MS = 50;

/** The auction module's browser part: figures, the signing table, the clock board, lot board and standings. */
export const auction = defineClient(auctionModule, (ctx) => {
  // Clicking a figure asks it for a line (a tip from Vole, a word from Penhallow).
  ctx.onEntityClick((id) => {
    const tag = ctx.entity(id)?.get(FigureTag);
    if (tag === undefined || tag.lines === null) return false;
    void ctx.send(TalkIntent, { entity: id });
    return true;
  }, 5);

  // The signing table (R1, R2): who is signed and the countdown.
  let table: { signed: string[]; pads: number; startsAt: number | null; busy: boolean } | null = null;
  ctx.on(TableEvent, (t) => {
    table = t;
  });
  ctx.panel({
    id: 'auction:table',
    title: 'Signing table',
    hud: true,
    position: 'top-right',
    mount(el) {
      el.style.cssText = 'background:rgba(20,22,30,0.85);border:1px solid #556;border-radius:6px;padding:6px 10px;min-width:200px';
      let last = '';
      ctx.onFrame(() => {
        const t = table;
        let text: string[];
        if (t === null) text = [];
        else if (t.busy) text = ['Signing table', 'A match is on. Sign for the next one after Closing.'];
        else {
          const left = t.startsAt === null ? null : Math.max(0, Math.ceil((t.startsAt * TICK_MS - ctx.clock()) / 1000));
          text = [
            `Signing table: ${t.signed.length} / ${t.pads}`,
            t.signed.length === 0 ? 'Stand on a blue pad to sign.' : t.signed.join(', '),
            left === null ? `Starts when 4 have signed.` : `Match starts in ${left} s`,
          ];
        }
        const key = text.join('\n');
        if (key === last) return;
        last = key;
        el.hidden = text.length === 0;
        el.replaceChildren(
          ...text.map((line, i) => {
            const d = document.createElement('div');
            d.textContent = line;
            if (i === 0) d.style.cssText = 'font-weight:bold;color:#ffd479';
            return d;
          }),
        );
      });
      return undefined;
    },
  });
  return {};
});
