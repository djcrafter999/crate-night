import { defineClient } from '@flagstone-engine/client';
import {
  auctionModule,
  ClockEvent,
  CrateTag,
  FigureTag,
  InspectEvent,
  InspectingEvent,
  InspectIntent,
  LotsEvent,
  type Phase,
  PhaseEvent,
  RevealEvent,
  StandingsEvent,
  TableEvent,
  TalkIntent,
} from './shared.ts';

const TICK_MS = 50;
const BOX = 'background:rgba(20,22,30,0.88);border:1px solid #556;border-radius:6px;padding:6px 10px';
const GOLD = '#ffd479';

type Line = string | { text: string; css?: string };
/** Replaces an element's lines when they change. */
function lines(el: HTMLElement, rows: readonly Line[], last: { key: string }): void {
  const key = JSON.stringify(rows);
  if (key === last.key) return;
  last.key = key;
  el.hidden = rows.length === 0;
  el.replaceChildren(
    ...rows.map((r) => {
      const d = document.createElement('div');
      if (typeof r === 'string') d.textContent = r;
      else {
        d.textContent = r.text;
        if (r.css !== undefined) d.style.cssText = r.css;
      }
      return d;
    }),
  );
}

const PHASE_NAMES: Record<Phase, string> = {
  gathering: 'Gathering',
  preview: 'Preview: look at the crates',
  call: 'The Call: step onto your pad!',
  clock: 'The clock is running',
  reveal: 'Reveal',
  sell_break: 'Sell break: the pawnbroker is open',
  last_preview: 'The Last Lot: look at the Quiet Crate',
  last_call: 'Last Call: sell what you can',
  closing: 'Closing time',
};
const SMELL_TEXT: Record<string, string> = { none: 'nothing' };
const smell = (s: string) => SMELL_TEXT[s] ?? s;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** The auction module's browser part: figures, the signing table, the clock board, lot board, standings and hint card. */
export const auction = defineClient(auctionModule, (ctx) => {
  const secondsTo = (tick: number | null) => (tick === null ? null : Math.max(0, Math.ceil((tick * TICK_MS - ctx.clock()) / 1000)));

  // Clicking a figure asks it for a line (a tip from Vole, a word from Penhallow).
  ctx.onEntityClick((id) => {
    const tag = ctx.entity(id)?.get(FigureTag);
    if (tag === undefined || tag.lines === null) return false;
    void ctx.send(TalkIntent, { entity: id });
    return true;
  }, 5);

  // State from the server's events.
  let table: { signed: string[]; pads: number; startsAt: number | null; busy: boolean } | null = null;
  let phase: { phase: Phase; round: number; lot: number; endsAt: number | null } | null = null;
  let clock: { round: number; lot: number; price: number; in: string[]; out: string[]; result: string | null; winner: string | null } | null = null;
  let round: { round: number; lots: { lot: number; size: string; stencil: string; weight: number; smell: string }[] } | null = null;
  type Reveal = { round: number; lot: number; stencil: string; size: string; contents: { name: string; count: number }[]; value: number; price: number; profit: number; winner: string | null };
  const results: Reveal[] = [];
  let standings: { name: string; booth: number; coin: number; lots: number; inLot: boolean | null }[] = [];
  ctx.on(TableEvent, (t) => {
    table = t;
  });
  ctx.on(PhaseEvent, (p) => {
    phase = p;
    if (p.phase === 'call' || p.phase === 'gathering') clock = null;
    if (p.phase === 'gathering') results.length = 0;
  });
  ctx.on(ClockEvent, (c) => {
    clock = c;
  });
  ctx.on(LotsEvent, (l) => {
    round = l;
  });
  ctx.on(RevealEvent, (r) => {
    results.push(r);
  });
  ctx.on(StandingsEvent, (s) => {
    standings = s.seats;
  });
  const inMatch = () => phase !== null && phase.phase !== 'closing' && table?.busy === true;

  // The clock board (top centre): the lot, its hints, the price in large type, and who is still in.
  ctx.panel({
    id: 'auction:clock',
    title: 'Clock board',
    hud: true,
    position: 'top-left',
    mount(el) {
      el.style.cssText = `${BOX};position:fixed;top:8px;left:50%;transform:translateX(-50%);min-width:280px;text-align:center`;
      const last = { key: '' };
      ctx.onFrame(() => {
        const p = phase;
        if (p === null || table?.busy !== true) return lines(el, [], last);
        el.dataset.phase = p.phase;
        const left = secondsTo(p.endsAt);
        const rows: Line[] = [
          p.round === 0 ? 'Crate Night' : p.round > ctx.config.rounds ? 'The Last Lot' : `Round ${p.round} of ${ctx.config.rounds}${p.lot > 0 ? `, lot ${p.lot}` : ''}`,
          { text: `${PHASE_NAMES[p.phase]}${left === null ? '' : ` (${left} s)`}`, css: `font-weight:bold;color:${GOLD}` },
        ];
        const lot = p.lot > 0 ? round?.lots.find((l) => l.lot === p.lot) : undefined;
        if (lot !== undefined && (p.phase === 'call' || p.phase === 'clock' || p.phase === 'reveal'))
          rows.push(`${lot.size} crate, ${lot.stencil}, ${lot.weight} kg, smells of ${smell(lot.smell)}`);
        const c = clock;
        if (c !== null && (p.phase === 'clock' || p.phase === 'reveal')) {
          rows.push({ text: `${c.price}`, css: 'font-size:30px;font-weight:bold;line-height:1.1' });
          if (c.result === 'sold') rows.push({ text: `Sold to ${c.winner} for ${c.price}!`, css: `color:${GOLD}` });
          else if (c.result === 'passed') rows.push('Passed in: nobody bid.');
          else rows.push(`In: ${c.in.join(', ')}`);
        }
        lines(el, rows, last);
      });
      return undefined;
    },
  });

  // Standings (left): every seat's coin and lots won; seats out of the lot greyed (R24).
  ctx.panel({
    id: 'auction:standings',
    title: 'Standings',
    hud: true,
    position: 'top-left',
    mount(el) {
      el.style.cssText = `${BOX};min-width:170px`;
      const last = { key: '' };
      ctx.onFrame(() => {
        if (!inMatch() && phase?.phase !== 'closing') return lines(el, [], last);
        const rows: Line[] = [{ text: 'Standings', css: `font-weight:bold;color:${GOLD}` }];
        for (const s of [...standings].sort((a, b) => b.coin - a.coin || b.lots - a.lots))
          rows.push({
            text: `${s.booth}. ${s.name}: ${s.coin} coin, ${s.lots} lot${s.lots === 1 ? '' : 's'}`,
            css: s.inLot === false ? 'color:#777' : s.inLot === true ? 'color:#9f9' : '',
          });
        lines(el, rows, last);
      });
      return undefined;
    },
  });

  // The lot board (right): this round's lots with their hints, then each lot's result; the last 4 results stay.
  ctx.panel({
    id: 'auction:lots',
    title: 'Lot board',
    hud: true,
    position: 'top-right',
    mount(el) {
      el.style.cssText = `${BOX};min-width:240px;max-width:320px`;
      const last = { key: '' };
      ctx.onFrame(() => {
        if (!inMatch() && phase?.phase !== 'closing') return lines(el, [], last);
        const rows: Line[] = [];
        const r = round;
        if (r !== null && phase !== null && phase.round === r.round && phase.phase !== 'sell_break' && phase.phase !== 'last_call') {
          rows.push({ text: r.round > ctx.config.rounds ? 'The Last Lot' : `Round ${r.round} lots`, css: `font-weight:bold;color:${GOLD}` });
          for (const l of r.lots) {
            const done = results.some((x) => x.round === r.round && x.lot === l.lot);
            rows.push({
              text: r.round > ctx.config.rounds ? `The Quiet Crate: ${l.size}, ${l.stencil}, ${l.weight} kg (packed with straw), ${smell(l.smell)}` : `${l.lot}. ${l.size} ${l.stencil}, ${l.weight} kg, ${smell(l.smell)}`,
              css: done ? 'color:#777;text-decoration:line-through' : l.lot === phase.lot ? `color:${GOLD}` : '',
            });
          }
        }
        const recent = results.slice(-4).reverse();
        if (recent.length > 0) rows.push({ text: 'Last results', css: `font-weight:bold;color:${GOLD};margin-top:4px` });
        for (const x of recent) {
          rows.push({
            text:
              x.winner === null
                ? `R${x.round} lot ${x.lot}: passed in (worth ${x.value})`
                : `R${x.round} lot ${x.lot}: ${x.winner} paid ${x.price}, worth ${x.value} (${signed(x.profit)})`,
            css: x.winner === null ? 'color:#aab' : x.profit >= 0 ? 'color:#9f9' : 'color:#f99',
          });
          rows.push({ text: `   ${x.contents.map((c) => `${c.count > 1 ? `${c.count} x ` : ''}${c.name}`).join(', ')}`, css: 'color:#bbc;font-size:11px' });
        }
        lines(el, rows, last);
      });
      return undefined;
    },
  });

  // The hint card (R10 to R12): clicking a crate shows its public hints, and in a Preview the Inspect button (R13).
  let card: number | null = null;
  /** Item counts this player learned by inspecting, by "round/lot". */
  const counts = new Map<string, number>();
  /** The inspect under way: the crate and when it started (client ms), or null. */
  let leaning: { crate: number; key: string; since: number; at: { x: number; y: number } } | null = null;
  let refusal = '';
  ctx.on(InspectEvent, (r) => {
    counts.set(`${r.round}/${r.lot}`, r.items);
    leaning = null;
  });
  ctx.on(InspectingEvent, (e) => {
    if (ctx.entity(e.crate) !== undefined) ctx.floatText(e.crate, `${e.name} leans in`, '#ddd', 1500);
  });
  const REFUSALS: Record<string, string> = {
    too_far: 'Stand right next to the crate to lean in.',
    already_inspected: 'You have used your inspect this Preview.',
    already_inspecting: 'Hold still...',
    not_in_preview: 'Inspect only during a Preview.',
    not_seated: 'Only seated bidders may inspect.',
  };
  /** Leans in to the crate on the hint card (the button, or E). */
  const inspectCard = (): void => {
    const id = card;
    const h = id === null ? undefined : ctx.entity(id)?.get(CrateTag);
    const me = ctx.self();
    const pos = me === null ? undefined : ctx.where(me);
    if (id === null || h === undefined || pos === undefined) return;
    refusal = '';
    leaning = { crate: id, key: `${h.round}/${h.lot}`, since: performance.now(), at: { x: Math.round(pos.x), y: Math.round(pos.y) } };
    void ctx.send(InspectIntent, { entity: id }).then((r) => {
      if (!r.ok) {
        leaning = null;
        refusal = REFUSALS[r.code ?? ''] ?? 'You cannot inspect that.';
      }
    });
  };
  ctx.bind('KeyE', 'Inspect the crate on the hint card', () => inspectCard());
  const hintCard = ctx.panel({
    id: 'auction:hint',
    title: 'Hint card',
    position: 'bottom-right',
    mount(el) {
      el.style.cssText = 'min-width:220px';
      const text = document.createElement('div');
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:8px;margin-top:6px';
      const button = document.createElement('button');
      button.textContent = 'Inspect';
      button.dataset.action = 'inspect';
      const ring = document.createElement('div');
      ring.style.cssText = 'width:22px;height:22px;border-radius:50%';
      const note = document.createElement('div');
      note.style.cssText = 'font-size:11px;color:#bbc';
      row.append(button, ring, note);
      el.append(text, row);
      button.addEventListener('click', () => inspectCard());
      button.title = 'Inspect (E)';
      const last = { key: '' };
      ctx.onFrame(() => {
        const h = card === null ? undefined : ctx.entity(card)?.get(CrateTag);
        if (h === undefined && card !== null) {
          card = null;
          hintCard.close();
        }
        lines(
          text,
          h === undefined
            ? []
            : [
                { text: h.round > ctx.config.rounds ? 'The Last Lot: the Quiet Crate' : `Lot ${h.lot} of round ${h.round}`, css: `font-weight:bold;color:${GOLD}` },
                `${h.size === 'large' ? 'Large' : 'Small'} crate, ${h.stencil === 'no stencil' ? 'no stencil' : `${h.stencil} stencil`}`,
                h.round > ctx.config.rounds ? `Weight: ${h.weight} kg (packed to weight with straw)` : `Weight: ${h.weight} kg exactly`,
                `Smells of ${smell(h.smell)}`,
                `Opening price: ${h.opening}`,
              ],
          last,
        );
        const key = h === undefined ? '' : `${h.round}/${h.lot}`;
        const known = counts.get(key);
        const previewing = phase?.phase === 'preview' || phase?.phase === 'last_preview';
        row.hidden = h === undefined || h.where !== 'plinth';
        button.hidden = known !== undefined || !previewing;
        // Moving cancels an inspect on the server; the ring follows.
        const me = ctx.self();
        const pos = me === null ? undefined : ctx.where(me);
        if (leaning !== null && pos !== undefined && (Math.round(pos.x) !== leaning.at.x || Math.round(pos.y) !== leaning.at.y)) leaning = null;
        if (leaning !== null && !previewing) leaning = null;
        const share = leaning !== null && leaning.key === key ? Math.min(1, (performance.now() - leaning.since) / ctx.config.inspectMs) : 0;
        ring.hidden = share === 0;
        ring.style.background = `conic-gradient(${GOLD} ${share * 360}deg, #334 0deg)`;
        button.disabled = leaning !== null;
        note.textContent =
          known !== undefined
            ? `You counted ${known} item${known === 1 ? '' : 's'} inside.`
            : leaning !== null
              ? 'Leaning in... hold still.'
              : refusal;
        note.dataset.items = known === undefined ? '' : String(known);
      });
      return undefined;
    },
  });
  ctx.onEntityClick((id) => {
    if (ctx.entity(id)?.get(CrateTag) === undefined) return false;
    if (card !== id) refusal = '';
    card = id;
    hintCard.open();
    return true;
  }, 5);
  ctx.on(PhaseEvent, (p) => {
    if (p.phase === 'gathering') counts.clear();
  });

  // The signing table (R1, R2): who is signed and the countdown. Hidden while a match runs.
  ctx.panel({
    id: 'auction:table',
    title: 'Signing table',
    hud: true,
    position: 'top-right',
    mount(el) {
      el.style.cssText = `${BOX};min-width:200px`;
      const last = { key: '' };
      ctx.onFrame(() => {
        const t = table;
        if (t === null || t.busy) return lines(el, [], last);
        const left = secondsTo(t.startsAt);
        lines(
          el,
          [
            { text: `Signing table: ${t.signed.length} / ${t.pads}`, css: `font-weight:bold;color:${GOLD}` },
            t.signed.length === 0 ? 'Stand on a blue pad to sign.' : t.signed.join(', '),
            left === null ? 'Starts when 4 have signed.' : `Match starts in ${left} s`,
          ],
          last,
        );
      });
      return undefined;
    },
  });
  return {};
});
