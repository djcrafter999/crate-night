import { defineClient } from '@flagstone-engine/client';
import { auctionModule, ClockEvent, CrateTag, FigureTag, type Phase, PhaseEvent, TableEvent, TalkIntent } from './shared.ts';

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

  // The hint card (R10 to R12): clicking a crate shows its public hints.
  const SMELL_TEXT: Record<string, string> = {
    rot: 'rot',
    fish: 'fish',
    spice: 'spice',
    perfume: 'perfume',
    tar: 'tar',
    none: 'nothing at all',
  };
  let card: number | null = null;
  const hintCard = ctx.panel({
    id: 'auction:hint',
    title: 'Hint card',
    position: 'bottom-right',
    mount(el) {
      el.style.cssText = 'min-width:220px';
      let last = '';
      ctx.onFrame(() => {
        const h = card === null ? undefined : ctx.entity(card)?.get(CrateTag);
        if (h === undefined && card !== null) {
          card = null;
          hintCard.close();
        }
        const lines =
          h === undefined
            ? []
            : [
                `Lot ${h.lot} of round ${h.round}`,
                `${h.size === 'large' ? 'Large' : 'Small'} crate, ${h.stencil === 'no stencil' ? 'no stencil' : `${h.stencil} stencil`}`,
                `Weight: ${h.weight} kg exactly`,
                `Smells of ${SMELL_TEXT[h.smell] ?? h.smell}`,
                `Opening price: ${h.opening}`,
              ];
        const key = lines.join('\n');
        if (key === last) return;
        last = key;
        el.replaceChildren(
          ...lines.map((line, i) => {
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
  ctx.onEntityClick((id) => {
    if (ctx.entity(id)?.get(CrateTag) === undefined) return false;
    card = id;
    hintCard.open();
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
  // The phase banner (R6): which part of the night it is and how long it lasts.
  const PHASE_NAMES: Record<Phase, string> = {
    gathering: 'Gathering',
    preview: 'Preview: look at the crates',
    call: 'The Call: step onto your pad',
    clock: 'The clock is running',
    reveal: 'Reveal',
    sell_break: 'Sell break: the pawnbroker is open',
    last_call: 'Last Call: sell what you can',
    closing: 'Closing time',
  };
  let phase: { phase: Phase; round: number; lot: number; endsAt: number | null } | null = null;
  ctx.on(PhaseEvent, (p) => {
    phase = p;
    if (p.phase === 'call') clock = null;
  });
  let clock: { price: number; in: string[]; result: string | null; winner: string | null } | null = null;
  ctx.on(ClockEvent, (c) => {
    clock = c;
  });
  ctx.panel({
    id: 'auction:phase',
    title: 'Phase',
    hud: true,
    position: 'top-right',
    mount(el) {
      el.style.cssText = 'background:rgba(20,22,30,0.85);border:1px solid #556;border-radius:6px;padding:6px 10px;min-width:200px';
      let last = '';
      ctx.onFrame(() => {
        const p = phase;
        const left = p?.endsAt == null ? null : Math.max(0, Math.ceil((p.endsAt * TICK_MS - ctx.clock()) / 1000));
        const where = p === null ? '' : p.round === 0 ? 'Before round 1' : `Round ${p.round}${p.lot > 0 ? `, lot ${p.lot}` : ''}`;
        const text = p === null ? [] : [where, `${PHASE_NAMES[p.phase]}${left === null ? '' : ` (${left} s)`}`];
        const c = clock;
        if (p !== null && c !== null && (p.phase === 'clock' || p.phase === 'reveal')) {
          text.push(`Price: ${c.price}`);
          if (c.result === 'sold') text.push(`Sold to ${c.winner} for ${c.price}!`);
          else if (c.result === 'passed') text.push('Passed in: nobody bid.');
          else text.push(`Still in: ${c.in.join(', ')}`);
        }
        const key = text.join('\n');
        if (key === last) return;
        last = key;
        el.hidden = text.length === 0;
        el.dataset.phase = p?.phase ?? '';
        el.replaceChildren(
          ...text.map((line, i) => {
            const d = document.createElement('div');
            d.textContent = line;
            if (i === 1) d.style.cssText = 'font-weight:bold;color:#ffd479';
            return d;
          }),
        );
      });
      return undefined;
    },
  });
  return {};
});
