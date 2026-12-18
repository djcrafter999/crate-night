import type { ChatApi } from '@flagstone-engine/chat/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { valueOf } from './lots.ts';
import type { Match, MatchParts } from './match.ts';
import { type auctionModule, type Band, RevealEvent, StandingsEvent } from './shared.ts';

type Ctx = ServerContext<typeof auctionModule>;

/** R23: the band a profit falls in. */
export function bandOf(profit: number | null): Band {
  if (profit === null) return 'passed';
  if (profit >= 100) return 'jackpot';
  if (profit >= 10) return 'good';
  if (profit >= -9) return 'wash';
  if (profit >= -59) return 'loss';
  return 'disaster';
}

/** "ann", "ann and bram", "ann, bram and cole". */
export function names(list: readonly string[]): string {
  return list.length <= 1 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
}

/** What each smell is like, for the call line's `{nose}` (story.md, Tone and voice). */
const NOSES: Record<string, string> = {
  rot: 'something that died at sea',
  fish: 'low tide on Gullet Quay',
  spice: 'Christmas in a pepper mill',
  perfume: "a duchess's handkerchief",
  tar: 'a shipyard on a hot day',
  none: 'an empty church',
  damp: 'bilge water',
};

/** A port's stencil as Vole says it: "Lisle stencil", or "no stencil". */
export function stencilWords(stencil: string): string {
  return stencil === 'no stencil' ? 'no stencil' : `${stencil.charAt(0)}${stencil.slice(1).toLowerCase()} stencil`;
}

/** Fills `{name}` placeholders; `{Name}` gives the value with a capital first letter. */
export function fill(line: string, values: Readonly<Record<string, string | number>>): string {
  return line.replace(/\{(\w+)\}/g, (all, key: string) => {
    const v = values[key] ?? values[key.toLowerCase()];
    if (v === undefined) return all;
    const text = String(v);
    return key[0] === key[0]?.toUpperCase() ? text.charAt(0).toUpperCase() + text.slice(1) : text;
  });
}

/**
 * The auctioneer (R22 to R24): Vole's banter on the match's cues, the
 * Reveal of every lot to every seat, and the standings whenever they change.
 */
export function revealPart(
  ctx: Ctx,
  chat: ChatApi,
  sealedBids: () => ReadonlyMap<EntityId, number> = () => new Map(),
  revealed: (m: Match, band: Band) => void = () => undefined,
): MatchParts & { say(m: Match, cue: string, values?: Record<string, string | number>): string | undefined } {
  const inventory = ctx.use('inventory');
  const banter = ctx.content('banter');
  const byCue = new Map<string, string[]>();
  for (const b of banter.values()) byCue.set(b.cue, [...(byCue.get(b.cue) ?? []), ...b.lines]);
  let lastStandings = '';

  /** One line of a cue, drawn with the seeded RNG, as a system line to the match's seats. */
  const say = (m: Match, cue: string, values: Record<string, string | number> = {}): string | undefined => {
    const lines = byCue.get(cue);
    if (lines === undefined || lines.length === 0) return undefined;
    const line = `Vole: ${fill(lines[ctx.world.rng.int(0, lines.length - 1)]!, values)}`;
    chat.system(line, seatsOf(m));
    return line;
  };
  const seatsOf = (m: Match): EntityId[] => m.present();

  /** R39: a human seat's chosen title, if any. */
  const titleOf = (s: Match['seats'][number]): { title?: string } => {
    const title = s.character === null || !ctx.has('logbook') ? null : ctx.use('logbook').shownTitle(s.character);
    return title === null ? {} : { title };
  };
  const standings = (m: Match, force = false, only?: readonly EntityId[]): void => {
    const inLot = m.phase === 'clock' ? m.inLot : null;
    // R30: a seat is away from the moment its player's connection drops, not only once the engine lets the character go.
    const online = new Set(ctx.players().filter((p) => p.online).map((p) => p.entity));
    const away = (s: Match['seats'][number]) => s.character !== null && (!m.instance.entities.exists(s.entity) || !online.has(s.entity));
    const seats = m.seats.map((s) => ({
      name: s.name,
      booth: s.booth,
      coin: m.coin(s),
      lots: s.lotsWon,
      inLot: inLot === null ? null : inLot.includes(s.entity),
      ...(s.left === true ? { away: 'left' as const } : away(s) ? { away: 'away' as const } : {}),
      ...titleOf(s),
    }));
    const key = JSON.stringify(seats);
    if (only !== undefined) {
      ctx.notify(StandingsEvent, { seats }, only);
      return;
    }
    if (!force && key === lastStandings) return;
    lastStandings = key;
    const to = m.audience();
    if (to.length > 0) ctx.notify(StandingsEvent, { seats }, to);
  };

  return {
    say,
    tick: (m) => standings(m),
    arrived: (m, entity) => standings(m, true, [entity]),
    entered(m, phase) {
      const lot = m.currentLot();
      switch (phase) {
        case 'gathering':
          standings(m, true);
          say(m, 'open');
          break;
        case 'preview': {
          say(m, 'preview', { round: m.round });
          // R35: the round's twist, named right after the Preview line.
          const twist = m.twist === null ? undefined : ctx.content('twist').get(m.twist);
          if (twist !== undefined) say(m, 'twist', { round: m.round, twist: twist.name, line: twist.line });
          break;
        }
        case 'call':
          if (lot !== undefined)
            say(m, 'call', {
              lot: m.lot,
              size: lot.hints.size,
              stencil: stencilWords(lot.hints.stencil),
              weight: lot.hints.weight,
              smell: lot.hints.smell === 'none' ? 'nothing' : lot.hints.smell,
              nose: NOSES[lot.hints.smell] ?? 'nothing in particular',
              opening: lot.hints.opening,
            });
          break;
        case 'reveal':
        case 'last_reveal': {
          if (lot === undefined || m.result === null) break;
          const last = phase === 'last_reveal';
          // R29: the Last Lot's Reveal shows every seat's bid, highest first.
          const bids = last
            ? [...sealedBids()]
                .map(([e, amount]) => ({ name: m.seatOf(e)?.name ?? `#${e}`, amount }))
                .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))
            : undefined;
          const value = valueOf(inventory, lot.contents);
          const winner = m.result.winner;
          // R35: the Customs Duty is part of what the winner paid.
          const duty = winner === null ? 0 : m.duty(m.result.price);
          const profit = winner === null ? null : value - m.result.price - duty;
          const band = bandOf(profit);
          // R38: the seat's best single-lot profit, for its logbook.
          if (winner !== null && profit !== null) winner.bestLot = Math.max(winner.bestLot ?? profit, profit);
          const contents = [...lot.contents].map(([item, count]) => ({
            item,
            name: inventory.item(item)?.name ?? item,
            count,
            value: (inventory.item(item)?.value ?? 0) * count,
          }));
          const to = m.audience();
          if (to.length > 0)
            ctx.notify(
              RevealEvent,
              {
                round: m.round,
                lot: m.lot,
                stencil: lot.hints.stencil,
                size: lot.hints.size,
                contents,
                value,
                price: m.result.price,
                profit: profit ?? 0,
                winner: winner?.name ?? null,
                band,
                ...(duty > 0 ? { duty } : {}),
                ...(bids === undefined ? {} : { bids }),
              },
              to,
            );
          // R22: a system line names the winner and the price.
          const what = last ? 'The Quiet Crate' : `Lot ${m.lot}`;
          chat.system(
            winner === null
              ? `${what} is passed in. It held ${value} coin of cargo.`
              : `${what} is knocked down to ${winner.name} for ${m.result.price} coin${duty > 0 ? ` plus ${duty} duty` : ''}. Value ${value}, profit ${profit! >= 0 ? '+' : ''}${profit}.`,
            seatsOf(m),
          );
          if (bids !== undefined)
            chat.system(bids.length === 0 ? 'Sealed bids: none.' : `Sealed bids: ${bids.map((b) => `${b.name} ${b.amount}`).join(', ')}.`, seatsOf(m));
          // R23: the burst over the cracked crate, and the crowd, follow the band.
          revealed(m, band);
          // R23: Vole's line from the band.
          say(m, band, {
            winner: winner?.name ?? '',
            // What the winner paid, Customs Duty included (R35).
            price: m.result.price + duty,
            value,
            profit: profit ?? 0,
            loss: profit === null ? 0 : -profit,
          });
          standings(m, true);
          break;
        }
        case 'sell_break':
          say(m, 'sell_break');
          break;
        case 'last_preview': {
          // The Prologue (story.md): Vole introduces the Quiet Crate, then Harrow speaks from the gallery.
          say(m, 'lastlot');
          const harrow = ctx.content('lines').get('crate-night:lines_harrow')?.lines.filter((l) => l.cue === 'lastlot') ?? [];
          if (harrow.length > 0) chat.system(harrow[ctx.world.rng.int(0, harrow.length - 1)]!.text, seatsOf(m));
          break;
        }
        case 'last_call':
          say(m, 'last_call');
          break;
      }
    },
    closed(m, winners) {
      const w = winners[0];
      // R32: when a regular wins (or shares) the night, the house wins.
      const cue = winners.some((x) => x.regular !== undefined) ? 'house_wins' : winners.length > 1 ? 'closing_shared' : 'closing';
      if (w !== undefined) say(m, cue, { winner: names(winners.map((x) => x.name)), coin: m.coin(w) });
      standings(m, true);
    },
  };
}
