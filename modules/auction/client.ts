import { defineClient } from '@flagstone-engine/client';
import type {} from '@flagstone-engine/audio/client';
import type {} from '@flagstone-engine/chat/client';
import type {} from '@flagstone-engine/inventory/client';
import { Bag } from '@flagstone-engine/inventory/shared';
import type {} from '@flagstone-engine/shops/client';
import { CloseShopIntent } from '@flagstone-engine/shops/shared';
import { Name } from '@flagstone-engine/sim';
import { Record as LogbookRecord } from '../logbook/shared.ts';
import { confirmButton } from './confirm.ts';
import { countItems, matchLine, tableLines, TWIST_TEXT } from './guide.ts';
import { BRASS, BRASS_LIGHT, BRASS_NUMERAL, CARD, GOLD, INK, installLoginTheme, installTheme, LOSS, MUTED, PROFIT, TWIST } from './theme.ts';
import { BOARD_TEXT, boardPlace, lotsHeight } from './layout.ts';
import {
  auctionModule,
  ClockEvent,
  ClosingEvent,
  CollectorEvent,
  CrateTag,
  FigureTag,
  InspectEvent,
  InspectingEvent,
  BidIntent,
  InspectIntent,
  LotsEvent,
  type Phase,
  PhaseEvent,
  RevealEvent,
  RulesEvent,
  SellSetIntent,
  StandingsEvent,
  TableEvent,
  TalkIntent,
  YourBidEvent,
} from './shared.ts';
import { closable, closeNewest } from './windows.ts';

// The browser tab and the login box's heading, which copies it. It runs when the page loads, before the login page is drawn.
// ENGINE-GAP: https://github.com/djcrafter999/crate-night/issues/160. Remove when the engine uses the game's `name`.
if (typeof document !== 'undefined') document.title = 'Crate Night';
installLoginTheme();

const TICK_MS = 50;
const QUAY = 'crate-night:quay';
const HALL = 'crate-night:hall';
/** The rules card's five lines (content/lines/lines_rules_card.json). */
const RULES_CARD = 'crate-night:lines_rules_card';
/** The credits: one line per CREDITS.md row (content/lines/lines_credits.json, #65). */
const CREDITS = 'crate-night:lines_credits';
const BOX = CARD;
/** The lot board's width at most, with its padding and the space to the window's edge. */
const LOTS_WIDTH = 300;
/** The booths' pads are on this row of the hall (map-scripts/hall.ts). */
const PAD_ROW = 9;
const STRONGBOX = 'crate-night:locked_strongbox';
/** The phases with nothing to look at on the stage or the dock: the lot board shows every result's contents. */
const BREAKS: ReadonlySet<Phase | undefined> = new Set<Phase | undefined>(['sell_break', 'last_call', 'closing']);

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
  last_preview: 'look at the Quiet Crate',
  sealed_bid: 'Sealed bids: set yours in the bid panel',
  last_reveal: 'The Quiet Crate is opened',
  last_call: 'Last Call: sell what you can',
  closing: 'Closing time',
};
const SMELL_TEXT: Record<string, string> = { none: 'nothing', damp: 'damp' };
const smell = (s: string) => SMELL_TEXT[s] ?? s;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** The auction module's browser part: figures, the signing table, the clock board, lot board, standings and hint card. */
export const auction = defineClient(auctionModule, (ctx) => {
  const secondsTo = (tick: number | null) => (tick === null ? null : Math.max(0, Math.ceil((tick * TICK_MS - ctx.clock()) / 1000)));

  // R33: the hall's own chat tab (/h from any tab); auctioneer lines arrive as system lines.
  installTheme(['auction', 'logbook']);
  if (ctx.has('chat')) ctx.use('chat').channel({ channel: 'auction:hall', label: 'Hall', slash: 'h', color: '#f3d9a4' });
  // The harbour at night (gulls, water, a creaking rope) on the ambient channel, on the quay only (M5).
  if (ctx.has('audio')) {
    let onQuay: boolean | null = null;
    ctx.onFrame(() => {
      const now = ctx.map()?.id === QUAY;
      if (now === onQuay) return;
      onQuay = now;
      ctx.use('audio').loop('crate-night:harbour', now ? 'crate-night:amb_harbour' : null);
    });
  }

  // Clicking a figure asks it for a line (a tip from Vole, a word from Penhallow).
  ctx.onEntityClick((id) => {
    const tag = ctx.entity(id)?.get(FigureTag);
    if (tag === undefined || tag.lines === null) return false;
    void ctx.send(TalkIntent, { entity: id });
    return true;
  }, 5);

  // State from the server's events.
  const tables = new Map<string, { table: string; signed: string[]; pads: number; startsAt: number | null; fillsAt: number | null; full: boolean; regulars: string[] }>();
  const inHall = () => ctx.map()?.id === HALL;
  let phase: { phase: Phase; round: number; lot: number; endsAt: number | null; twist: string | null } | null = null;
  let clock: { round: number; lot: number; price: number; in: string[]; out: string[]; result: string | null; winner: string | null } | null = null;
  let round: { round: number; lots: { lot: number; size: string; stencil: string; weight: number; smell: string; peek?: string }[] } | null = null;
  type Reveal = { round: number; lot: number; stencil: string; size: string; contents: { name: string; count: number }[]; value: number; price: number; profit: number; winner: string | null; duty?: number; bids?: { name: string; amount: number }[] };
  const results: Reveal[] = [];
  /** How the night ended (R7), from Closing until the next match. */
  let night: { winners: string[]; standings: { name: string; coin: number; lots: number }[] } | null = null;
  let standings: { name: string; booth: number; coin: number; lots: number; inLot: boolean | null; away?: 'left' | 'away'; title?: string }[] = [];
  ctx.on(TableEvent, (t) => {
    tables.set(t.table, t);
  });
  // Back on the quay the match's boards go; a hall copy sends its state on arrival.
  ctx.onMapEnter((map) => {
    if (map.id !== HALL) {
      phase = null;
      clock = null;
      round = null;
      results.length = 0;
      standings = [];
    }
  });
  ctx.on(PhaseEvent, (p) => {
    phase = p;
    if (p.phase === 'call' || p.phase === 'gathering') clock = null;
    if (p.phase === 'gathering') {
      results.length = 0;
      night = null;
    }
  });
  ctx.on(ClockEvent, (c) => {
    clock = c;
  });
  ctx.on(ClosingEvent, (c) => {
    night = c;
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
  /** What the clock board's last line, on what to do next, is made from (guide.ts). */
  const lineView = (now: Phase, inRound: number, lot: number): Parameters<typeof matchLine>[0] => {
    const id = ctx.self();
    const at = id === null ? undefined : ctx.where(id);
    const bag = id === null ? [] : (ctx.entity(id)?.get(Bag)?.slots ?? []);
    const result = results.at(-1);
    const me = myName();
    return {
      phase: now,
      onPad: at !== undefined && Math.round(at.y) === PAD_ROW,
      inLot: me !== undefined && clock?.in.includes(me) === true,
      result: result === undefined || result.round !== inRound || result.lot !== lot ? null : { mine: result.winner === me, paid: result.price + (result.duty ?? 0), value: result.value },
      moreLots: round !== null && lot < round.lots.length,
      inspected: [...counts.keys()].some((k) => k.startsWith(`${inRound}/`)),
      cargo: countItems(bag, (item) => (ctx.use('inventory').item(item)?.value ?? 0) > 0),
      strongboxes: countItems(bag, (item) => item === STRONGBOX),
      atCounter: ctx.use('shops').current() !== null,
      bid: myBid,
      closing: night,
      me,
    };
  };
  const twistText = (name: string): string => {
    const twist = [...ctx.content('twist').values()].find((t) => t.name === name);
    return twist === undefined ? '' : `, ${TWIST_TEXT[twist.effect]}`;
  };
  const inMatch = () => phase !== null && phase.phase !== 'closing' && inHall();

  // The clock board (top centre): the lot, its hints, the price in large type, and who is still in.
  // Laid out wide and low (text left, price right) so the lot stand on the stage stays in view from the booths.
  ctx.panel({
    id: 'auction:clock',
    title: 'Clock board',
    hud: true,
    position: 'top-left',
    mount(el) {
      el.style.cssText = `${BRASS};position:fixed;top:8px;left:50%;transform:translateX(-50%);min-width:min(260px, calc(100vw - 42px));max-width:${BOARD_TEXT}px;display:none;gap:10px;align-items:center;padding:4px 10px;font-size:12px`;
      const text = document.createElement('div');
      text.style.cssText = 'text-align:left;line-height:1.25';
      const big = document.createElement('div');
      big.style.cssText = 'text-align:center;line-height:1.1';
      el.append(text, big);
      const last = { key: '' };
      const lastBig = { key: '' };
      // The standings, and a note above them, are in the same corner: in a narrow or zoomed-in window they would cover the board.
      const place = (): void => {
        const cards = [...(el.parentElement?.children ?? [])].filter((c) => c !== el).map((c) => c.getBoundingClientRect()).filter((b) => b.width > 0);
        const corner = cards.length === 0 ? null : { right: Math.max(...cards.map((b) => b.right)), bottom: Math.max(...cards.map((b) => b.bottom)) };
        const at = boardPlace(window.innerWidth, corner);
        el.style.left = at.left === null ? '50%' : `${at.left}px`;
        el.style.transform = at.left === null ? 'translateX(-50%)' : 'none';
        el.style.top = `${at.top}px`;
        el.style.maxWidth = `${at.text}px`;
      };
      ctx.onFrame(() => {
        const p = phase;
        if (p === null || !inHall()) {
          el.style.display = 'none';
          return;
        }
        el.style.display = 'flex';
        el.dataset.phase = p.phase;
        const left = secondsTo(p.endsAt);
        const title = p.round === 0 || p.phase === 'last_call' || p.phase === 'closing' ? 'Crate Night' : p.round > ctx.config.rounds ? 'The Last Lot' : `Round ${p.round} of ${ctx.config.rounds}${p.lot > 0 ? `, lot ${p.lot}` : ''}`;
        const rows: Line[] = [{ text: `${title}: ${PHASE_NAMES[p.phase]}${left === null ? '' : ` (${left} s)`}`, css: `font-weight:bold;color:${BRASS_LIGHT}` }];
        // R35: the round's twist, under the title for the whole round.
        if (p.twist !== null && p.round > 0 && p.round <= ctx.config.rounds) rows.push({ text: `Twist: ${p.twist}${twistText(p.twist)}`, css: 'color:#f0a0c0;font-weight:bold' });
        const right: Line[] = [];
        const lot = p.lot > 0 ? round?.lots.find((l) => l.lot === p.lot) : undefined;
        if (lot !== undefined && (p.phase === 'call' || p.phase === 'clock' || p.phase === 'reveal' || p.phase === 'sealed_bid' || p.phase === 'last_reveal'))
          rows.push(`${lot.size}, ${lot.stencil}, ${lot.weight} kg, ${smell(lot.smell)}`);
        // R29: the Last Lot's Reveal: who won. Every sealed bid is on the lot board: eight of them here covered Harrow.
        const lastResult = results.at(-1);
        if (p.phase === 'last_reveal' && lastResult !== undefined && lastResult.round === p.round) {
          right.push(
            lastResult.winner === null
              ? { text: 'Passed in', css: 'font-size:18px;font-weight:bold' }
              : { text: `${lastResult.price}`, css: `font-size:32px;${BRASS_NUMERAL}` },
          );
          if (lastResult.winner !== null) rows.push({ text: `Sold to ${lastResult.winner} for ${lastResult.price}!`, css: `color:${BRASS_LIGHT}` });
        }
        const c = clock;
        if (c !== null && (p.phase === 'clock' || p.phase === 'reveal')) {
          right.push({ text: `${c.price}`, css: `font-size:32px;${BRASS_NUMERAL}` });
          if (c.result === 'sold') rows.push({ text: `Sold to ${c.winner} for ${c.price}!`, css: `color:${BRASS_LIGHT}` });
          else if (c.result === 'passed') rows.push('Passed in: nobody bid.');
          else rows.push(`In: ${c.in.join(', ')}`);
        }
        const next = matchLine(lineView(p.phase, p.round, p.lot));
        if (next !== '') rows.push({ text: next, css: 'color:#fff;margin-top:2px' });
        lines(text, rows, last);
        lines(big, right, lastBig);
        place();
      });
      return undefined;
    },
  });

  // Standings (left): every seat's coin and lots won; seats out of the lot greyed (R24). Kept low: with eight seats it
  // must end above the row Vole and the lot stand on, which is behind it from booth 8 in a window 768 px high.
  ctx.panel({
    id: 'auction:standings',
    title: 'Standings',
    hud: true,
    position: 'top-left',
    mount(el) {
      // `relative` keeps the Leave button on this card when a note opens above it in the same corner.
      el.style.cssText = `${BOX};position:relative;min-width:220px;padding:4px 10px`;
      el.hidden = true;
      const text = document.createElement('div');
      text.style.lineHeight = '14px';
      // R31: leaving the match, in two clicks with a pause between them (no browser dialog): the seat stays in the standings.
      const leave = document.createElement('button');
      leave.dataset.action = 'leave';
      leave.style.cssText = 'position:absolute;top:3px;right:8px;font-size:12px;line-height:14px;padding:0 8px';
      confirmButton(leave, { label: 'Leave the match', again: 'Click again to leave', confirmed: () => void ctx.command('/leave') });
      el.append(text, leave);
      const last = { key: '' };
      ctx.onFrame(() => {
        const shown = inMatch() || phase?.phase === 'closing';
        el.hidden = !shown;
        leave.hidden = !inMatch();
        if (!shown) return lines(text, [], last);
        const rows: Line[] = [{ text: 'Standings', css: `font-weight:bold;color:${GOLD};line-height:16px` }];
        for (const s of [...standings].sort((a, b) => b.coin - a.coin || b.lots - a.lots))
          rows.push({
            text: `${s.name}${s.name === myName() ? ' (you)' : ''}${s.title === undefined ? '' : `, ${s.title}`}: ${s.coin} coin, ${s.lots} lot${s.lots === 1 ? '' : 's'}, booth ${s.booth}${s.away === 'left' ? ' (left)' : s.away === 'away' ? ' (away)' : ''}`,
            css: s.away !== undefined || s.inLot === false ? `color:${MUTED}` : s.inLot === true ? `color:${PROFIT};font-weight:bold` : '',
          });
        lines(text, rows, last);
      });
      return undefined;
    },
  });

  // The lot board (bottom right, where the stage never is: at the top it hid the lot from booths 1 and 2): this round's lots with their hints, then each lot's result; the last 4 results stay.
  ctx.panel({
    id: 'auction:lots',
    title: 'Lot board',
    hud: true,
    position: 'bottom-right',
    mount(el) {
      el.style.cssText = `${BOX};min-width:220px;max-width:clamp(220px, calc(50vw - 196px), 270px);box-sizing:content-box;overflow-y:auto;font-size:12px`;
      el.hidden = true;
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
              text: `${r.round > ctx.config.rounds ? `The Quiet Crate: ${l.size}, ${l.stencil}, ${l.weight} kg (packed with straw), ${smell(l.smell)}` : `${l.lot}. ${l.size} ${l.stencil}, ${l.weight} kg, ${smell(l.smell)}${l.peek === undefined ? '' : `; peek: ${l.peek}`}`}${counted(r.round, l.lot)}`,
              css: done ? `color:${MUTED};text-decoration:line-through` : l.lot === phase.lot ? `color:${GOLD};font-weight:bold` : '',
            });
          }
        }
        // R29: every sealed bid, highest first, while the Quiet Crate is opened.
        const opened = results.at(-1);
        if (phase?.phase === 'last_reveal' && opened !== undefined && opened.round === phase.round) {
          rows.push({ text: 'Sealed bids', css: `font-weight:bold;color:${GOLD};margin-top:4px` });
          rows.push([...(opened.bids ?? [])].sort((a, b) => b.amount - a.amount).map((b) => `${b.name} ${b.amount}`).join(', ') || 'none');
        }
        const recent = results.slice(-4).reverse();
        if (recent.length > 0) rows.push({ text: 'Last results', css: `font-weight:bold;color:${GOLD};margin-top:4px` });
        for (const x of recent) {
          rows.push({
            text:
              x.winner === null
                ? `${x.round > ctx.config.rounds ? 'Last Lot' : `R${x.round} lot ${x.lot}`}: passed in (worth ${x.value})`
                : `${x.round > ctx.config.rounds ? 'Last Lot' : `R${x.round} lot ${x.lot}`}: ${x.winner} paid ${x.price}${x.duty === undefined ? '' : ` + ${x.duty} duty`}, worth ${x.value} (${signed(x.profit)})`,
            css: x.winner === null ? `color:${MUTED}` : x.profit >= 100 ? `color:${GOLD};font-weight:bold` : x.profit >= 0 ? `color:${PROFIT}` : `color:${LOSS}`,
          });
          // Older contents only while selling and at Closing: the short board leaves the dock's crates in view.
          if (x !== recent[0] && !BREAKS.has(phase?.phase)) continue;
          rows.push({ text: `   ${x.contents.map((c) => `${c.count > 1 ? `${c.count} x ` : ''}${c.name}`).join(', ')}`, css: `color:${MUTED};font-size:12px` });
        }
        lines(el, rows, last);
        // The bag or a card above it in a small window: the board gives up its height, so that their tops stay in view.
        const others = [...(el.parentElement?.children ?? [])].filter((c) => c !== el).map((c) => c.getBoundingClientRect()).filter((b) => b.height > 0);
        const clockBox = document.querySelector('[data-panel="auction:clock"]')?.getBoundingClientRect();
        const left = Math.min(window.innerWidth - LOTS_WIDTH, ...others.map((b) => b.left));
        const top = clockBox !== undefined && clockBox.right > left ? clockBox.bottom : 0;
        const height = lotsHeight(window.innerHeight, others.map((b) => b.height), top);
        el.style.display = height === 0 ? 'none' : '';
        el.style.maxHeight = `${height - 14}px`;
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
  /** What this player's inspect told them of a lot, for the lot board, or nothing. */
  const counted = (inRound: number, lot: number): string => {
    const n = counts.get(`${inRound}/${lot}`);
    return n === undefined ? '' : `; you counted ${n}`;
  };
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
  const hintCard = closable(ctx.panel({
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
      note.style.cssText = `font-size:12px;color:${MUTED}`;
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
                ...(h.peek === undefined ? [] : [{ text: `Through the loose lid: ${h.peek}`, css: `color:${TWIST}` }]),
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
        ring.style.background = `conic-gradient(${GOLD} ${share * 360}deg, #d8c8a0 0deg)`;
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
  }));
  ctx.onEntityClick((id) => {
    if (ctx.entity(id)?.get(CrateTag) === undefined) return false;
    if (card !== id) refusal = '';
    card = id;
    hintCard.open();
    return true;
  }, 5);
  ctx.on(PhaseEvent, (p) => {
    if (p.phase === 'gathering') counts.clear();
    // Into the booths: the card would cover the far ones in a small window, and what it says is on the lot board.
    if ((p.phase === 'call' && p.lot === 1) || p.phase === 'sealed_bid') hintCard.close();
  });

  // The collector's panel (R34): on a collector tile in a selling phase, every set with the items held, and Sell Set when one is complete.
  let collectorSets: { id: string; name: string; bonus: number; pays: number; items: { name: string; value: number; held: boolean }[] }[] = [];
  let collectorNote = '';
  const SET_REFUSALS: Record<string, string> = {
    set_incomplete: 'You do not hold one of each yet.',
    collector_closed: 'The collector buys only at the breaks.',
    not_at_table: 'Stand at the collector\'s table.',
  };
  const collectorPanel = ctx.panel({
    id: 'auction:collector',
    title: "The collector's table",
    position: 'bottom-right',
    mount(el) {
      el.style.cssText = 'min-width:300px;max-width:360px';
      const list = document.createElement('div');
      const foot = document.createElement('div');
      foot.style.cssText = `font-size:12px;color:${MUTED};margin-top:4px`;
      el.append(list, foot);
      let last = '';
      ctx.onFrame(() => {
        foot.textContent = collectorNote !== '' ? collectorNote : 'One of each item sells for their values plus the bonus.';
        const key = JSON.stringify(collectorSets);
        if (key === last) return;
        last = key;
        list.replaceChildren(
          ...collectorSets.map((set) => {
            const box = document.createElement('div');
            box.style.cssText = 'margin:4px 0 8px';
            const held = set.items.filter((i) => i.held).length;
            const ready = held === set.items.length;
            const head = document.createElement('div');
            head.style.cssText = `font-weight:bold;color:${ready ? GOLD : INK}`;
            head.textContent = `${set.name}: ${held}/${set.items.length}, pays ${set.pays} (bonus ${set.bonus})`;
            const items = document.createElement('div');
            items.style.cssText = 'font-size:12px';
            items.textContent = set.items.map((i) => `${i.held ? '✓' : '·'} ${i.name}`).join('   ');
            box.append(head, items);
            if (ready) {
              const sell = document.createElement('button');
              sell.textContent = `Sell Set for ${set.pays}`;
              sell.dataset.action = `sell-${set.id}`;
              sell.style.cssText = 'margin-top:3px';
              sell.addEventListener('click', () => {
                void ctx.send(SellSetIntent, { set: set.id }).then((r) => {
                  collectorNote = r.ok ? '' : (SET_REFUSALS[r.code ?? ''] ?? 'The collector refuses.');
                });
              });
              box.append(sell);
            }
            return box;
          }),
        );
      });
      return undefined;
    },
  });
  ctx.on(CollectorEvent, (c) => {
    collectorSets = c.sets;
    collectorNote = '';
    if (c.open) collectorPanel.open();
    else collectorPanel.close();
  });

  // The bid panel (R29): during the Last Lot's sealed bidding, a number field, minus and plus 5, the seat's coin and the timer.
  let myBid: number | null = null;
  let bidRefusal = '';
  ctx.on(YourBidEvent, (b) => {
    myBid = b.amount;
    bidRefusal = '';
  });
  ctx.on(PhaseEvent, (p) => {
    if (p.phase === 'sealed_bid') {
      myBid = null;
      bidRefusal = '';
    }
  });
  const myName = (): string | undefined => {
    const me = ctx.self();
    return me === null ? undefined : ctx.entity(me)?.get(Name)?.name;
  };
  const myCoin = (): number | undefined => standings.find((s) => s.name === myName())?.coin;
  const BID_REFUSALS: Record<string, string> = {
    below_opening: 'The opening bid is 20.',
    over_coin: 'You do not have that much coin.',
    not_bidding: 'Bidding is closed.',
    not_seated: 'Only seated bidders may bid.',
  };
  let field: HTMLInputElement | null = null;
  const sendBid = (): void => {
    const amount = Math.floor(Number(field?.value ?? ''));
    if (!Number.isFinite(amount)) return;
    void ctx.send(BidIntent, { amount }).then((r) => {
      if (!r.ok) bidRefusal = BID_REFUSALS[r.code ?? ''] ?? 'That bid is refused.';
    });
  };
  const nudge = (by: number): void => {
    if (field === null) return;
    const coin = myCoin() ?? 0;
    const now = Math.floor(Number(field.value || '0'));
    field.value = String(Math.max(20, Math.min(coin, (Number.isFinite(now) ? now : 20) + by)));
  };
  const bidPanel = ctx.panel({
    id: 'auction:bid',
    title: 'Sealed bid',
    position: 'bottom-right',
    mount(el) {
      el.style.cssText = 'min-width:240px';
      const head = document.createElement('div');
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:6px;align-items:center;margin:6px 0';
      const minus = document.createElement('button');
      minus.textContent = '-5';
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '20';
      input.step = '1';
      input.value = '20';
      input.style.cssText = 'width:80px;font-size:18px;text-align:right';
      field = input;
      const plus = document.createElement('button');
      plus.textContent = '+5';
      const place = document.createElement('button');
      place.textContent = 'Bid';
      place.dataset.action = 'bid';
      row.append(minus, input, plus, place);
      const foot = document.createElement('div');
      foot.style.cssText = `font-size:12px;color:${MUTED}`;
      el.append(head, row, foot);
      minus.addEventListener('click', () => nudge(-5));
      plus.addEventListener('click', () => nudge(5));
      place.addEventListener('click', sendBid);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          sendBid();
        }
      });
      const last = { key: '' };
      ctx.onFrame(() => {
        const left = secondsTo(phase?.endsAt ?? null);
        input.max = String(myCoin() ?? 0);
        lines(
          head,
          [
            { text: 'The Quiet Crate: sealed bid', css: `font-weight:bold;color:${GOLD}` },
            `Your coin: ${myCoin() ?? '?'}   Time left: ${left ?? 0} s`,
            { text: myBid === null ? 'You have not bid.' : `Your bid: ${myBid}`, css: myBid === null ? `color:${MUTED}` : `color:${PROFIT};font-weight:bold` },
          ],
          last,
        );
        foot.textContent = bidRefusal !== '' ? bidRefusal : 'Nobody sees your bid until the Reveal. Keys: - and = to change, B to bid.';
      });
      return undefined;
    },
  });
  ctx.bind('Equal', 'Raise the sealed bid by 5', () => phase?.phase === 'sealed_bid' && nudge(5));
  ctx.bind('Minus', 'Lower the sealed bid by 5', () => phase?.phase === 'sealed_bid' && nudge(-5));
  ctx.bind('KeyB', 'Place the sealed bid', () => phase?.phase === 'sealed_bid' && sendBid());
  ctx.on(PhaseEvent, (p) => {
    const seated = standings.some((s) => s.name === myName());
    if (p.phase === 'sealed_bid' && seated) {
      bidPanel.open();
      if (field !== null) field.value = '20';
    } else bidPanel.close();
  });

  // The rules card (design.md, Rules card): the rules in five short lines, from the R key and /rules (the notice board opens the Logbook, which points here).
  const rulesCard = closable(ctx.panel({
    id: 'auction:rules',
    title: 'The rules',
    position: 'center',
    mount(el) {
      el.style.cssText = 'max-width:min(420px, calc(100vw - 40px));line-height:1.45';
      const card = ctx.content('lines').get(RULES_CARD);
      for (const l of card?.lines ?? []) {
        const row = document.createElement('p');
        row.style.cssText = 'margin:0 0 8px';
        const [head, ...rest] = l.text.split(': ');
        const b = document.createElement('b');
        b.style.color = GOLD;
        b.textContent = `${head}: `;
        row.append(b, rest.join(': '));
        el.append(row);
      }
      // #65: the art, sound and music sources and their licenses.
      const credits = document.createElement('button');
      credits.textContent = 'Credits (H)';
      credits.addEventListener('click', () => {
        rulesCard.close();
        creditsPanel.open();
      });
      el.append(credits);
      return undefined;
    },
  }));
  ctx.bind('KeyR', 'The rules card', () => rulesCard.toggle());
  ctx.on(RulesEvent, () => rulesCard.open()); // /rules

  // #65: the credits, from the Credits button on the rules card: every source in CREDITS.md with its license.
  const creditsPanel = closable(ctx.panel({
    id: 'auction:credits',
    title: 'Credits',
    position: 'center',
    mount(el) {
      el.style.cssText = 'max-width:min(520px, calc(100vw - 40px));line-height:1.4;font-size:13px';
      const intro = document.createElement('p');
      intro.style.cssText = `margin:0 0 8px;color:${MUTED}`;
      intro.textContent = 'Crate Night runs on the Flagstone engine. Its art, sounds and music:';
      el.append(intro);
      for (const l of ctx.content('lines').get(CREDITS)?.lines ?? []) {
        const row = document.createElement('p');
        row.style.cssText = 'margin:0 0 6px';
        const b = document.createElement('b');
        b.style.color = GOLD;
        b.textContent = `${l.cue ?? ''}: `;
        row.append(b, l.text.slice((l.cue ?? '').length + 2));
        el.append(row);
      }
      return undefined;
    },
  }));
  ctx.bind('KeyH', 'The credits', () => {
    rulesCard.close();
    creditsPanel.toggle();
  });

  ctx.bind('Escape', 'Close the newest window', () => {
    if (!closeNewest() && ctx.use('shops').current() !== null) void ctx.send(CloseShopIntent, {});
  });

  // The quay's signing tables (R1, R2, R4): who is signed at each and the countdown. Shown on the quay only.
  ctx.panel({
    id: 'auction:table',
    title: 'Signing tables',
    hud: true,
    position: 'top-right',
    mount(el) {
      el.style.cssText = `${BOX};min-width:200px;max-width:300px`;
      el.hidden = true; // until the player is in the world: no empty card on the character screen
      const last = { key: '' };
      ctx.onFrame(() => {
        if (ctx.map()?.id !== QUAY) return lines(el, [], last);
        const rows: Line[] = [];
        // First-time help (#58): a character with no matches is pointed to the rules card.
        const me = ctx.self();
        if (me !== null && (ctx.entity(me)?.get(LogbookRecord)?.matches ?? 0) === 0)
          rows.push({ text: 'New here? Press R for the rules, or click Minnow.', css: `color:${PROFIT};font-weight:bold;margin-bottom:4px` });
        for (const t of [...tables.values()].sort((a, b) => a.table.localeCompare(b.table))) {
          const [who, when] = tableLines(t, { startsIn: secondsTo(t.startsAt), fillsIn: secondsTo(t.fillsAt), me: myName() });
          rows.push(
            { text: `Table ${t.table}: ${t.signed.length} / ${t.pads}`, css: `font-weight:bold;color:${GOLD}` },
            who,
            ...(t.regulars.length > 0 ? [{ text: `With the house: ${t.regulars.join(', ')}`, css: `color:${MUTED}` }] : []),
            when,
          );
        }
        lines(el, rows, last);
      });
      return undefined;
    },
  });
  return {};
});
