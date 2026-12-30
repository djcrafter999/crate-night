import type { Phase, TwistEffect } from './shared.ts';

/** What the boards tell a player to do next: plain text from what the player can already see, tested without a browser. */

/**
 * A signing table's two lines on the quay (R1 to R4): who is signed, and what starts the match.
 * With 2 or 3 signed the house fills the table (R3), so nobody waits for a fourth player who is not needed.
 */
export function tableLines(
  t: { readonly table: string; readonly signed: readonly string[]; readonly full: boolean },
  at: { readonly startsIn: number | null; readonly fillsIn: number | null; readonly me: string | undefined },
): readonly [who: string, when: string] {
  const n = t.signed.length;
  const mine = at.me !== undefined && t.signed.includes(at.me);
  const who =
    n === 0 ? `Stand on ${t.table === 'A' ? 'a blue pad, on the left,' : 'an orange pad, on the right,'} to sign.` : t.signed.map((s) => (s === at.me ? `${s} (you)` : s)).join(', ');
  if (t.full) return [who, 'The hall is full: next table in a moment.'];
  if (at.startsIn !== null) return [who, `Match starts in ${at.startsIn} s${mine ? ': stay on your pad' : ''}`];
  if (at.fillsIn !== null) return [who, `Starts at 4. The house fills the seats in ${at.fillsIn} s.`];
  if (n === 1) return [who, 'One more player is enough: the house fills the rest.'];
  return [who, 'Starts with 4, or with 2 and the house.'];
}

/** What the match line (the clock board's last line) is made from: all of it the player's own or public. */
export interface LineView {
  readonly phase: Phase;
  /** The player stands on their booth's pad. */
  readonly onPad: boolean;
  /** The player is still in the lot on the clock. */
  readonly inLot: boolean;
  /** This lot's result, in a Reveal: did the player win it, what did the winner pay (duty included), and what is it worth. */
  readonly result: { readonly mine: boolean; readonly paid: number; readonly value: number } | null;
  /** Another lot of this round is still to be called. */
  readonly moreLots: boolean;
  /** The player has used their inspect in this Preview. */
  readonly inspected: boolean;
  /** Items in the bag the pawnbroker buys (worth more than 0: R25), and locked strongboxes. */
  readonly cargo: number;
  readonly strongboxes: number;
  /** The pawnbroker's window is open. */
  readonly atCounter: boolean;
  /** The player's sealed bid, or null. */
  readonly bid: number | null;
  /** The night's end (R7), once it has closed. */
  readonly closing: { readonly winners: readonly string[]; readonly standings: readonly { readonly name: string; readonly coin: number }[] } | null;
  readonly me: string | undefined;
}

/** How many items in a bag pass `want`, counting every item of a stack. */
export function countItems(bag: readonly ({ readonly item: string; readonly count: number } | null)[], want: (item: string) => boolean): number {
  return bag.reduce((n, s) => n + (s !== null && want(s.item) ? s.count : 0), 0);
}

const items = (n: number) => `${n} item${n === 1 ? '' : 's'}`;
const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;

/** One line on what the player can do now, or what just happened to them. */
export function matchLine(v: LineView): string {
  switch (v.phase) {
    case 'gathering':
      return 'Four crates come out on the dock soon. R opens the rules.';
    case 'preview':
      return v.inspected ? 'That was your inspect for this round. The bidding is next.' : 'Click a crate for its card. Stand beside one and press E to count what is inside.';
    case 'call':
      return v.onPad ? 'You are on your pad, so you are bidding. S steps back.' : 'Press W to step onto your pad and bid, or stay back to skip this lot.';
    case 'clock':
      return v.inLot ? 'You are in. S steps back and out. The last one on wins.' : 'You are out of this lot. Wait for the next call.';
    case 'reveal': {
      const won = v.result?.mine === true ? `You won it for ${v.result.paid}, and it is worth ${v.result.value}. Sell it at the break.` : '';
      // A winner is still on the pad, and so in the next lot unless they step back (R15).
      const back = v.onPad && v.moreLots ? 'Press S to step back, or you are in the next lot too.' : '';
      return [won, back].filter((s) => s !== '').join(' ');
    }
    case 'sell_break':
    case 'last_call': {
      const last = v.phase === 'last_call' ? ' What is left in your bag counts for nothing.' : '';
      if (v.atCounter && v.cargo > 0) return `Press Sell for one, or Sell all for a stack.${last}`;
      if (v.cargo > 0) return `You hold ${items(v.cargo)}. Walk east (right) to Penhallow's counter to sell.${last}`;
      if (v.strongboxes > 0) return `Open your strongbox: I for your bag, then double-click it.${last}`;
      return v.phase === 'last_call' ? 'Nothing left to sell. The night closes next.' : 'Nothing to sell. The next round starts soon.';
    }
    case 'last_preview':
      return v.inspected ? 'That was your inspect. One sealed bid each is next.' : 'It stands in the middle of the dock. Click it, or press E beside it to count.';
    case 'sealed_bid':
      return v.bid === null ? 'Set your bid at the lower right, then press B. The highest bid wins and pays it.' : `Your bid is ${v.bid}. You can change it until time is up.`;
    case 'last_reveal':
      return v.result?.mine === true ? `You won it for ${v.result.paid}, and it is worth ${v.result.value}. Sell it at Last Call.` : '';
    case 'closing':
      return closingLine(v);
  }
}

/** Closing (R7): who won, and where the player came. */
function closingLine({ closing, me }: LineView): string {
  if (closing === null) return '';
  const coin = (name: string | undefined) => closing.standings.find((s) => s.name === name)?.coin;
  const top = coin(closing.winners[0]) ?? 0;
  const mine = coin(me);
  const shared = closing.winners.length > 1;
  if (me !== undefined && closing.winners.includes(me)) return shared ? `You share the night with ${top} coin!` : `You win the night with ${top} coin!`;
  const won = `${closing.winners.join(shared && closing.winners.length === 2 ? ' and ' : ', ')} ${shared ? 'share' : 'wins'} the night with ${top} coin.`;
  if (mine === undefined) return won;
  // A tie on coin that the winner took on lots (R7) still comes after every winner.
  const place = Math.max(closing.winners.length + 1, 1 + closing.standings.filter((s) => s.coin > mine).length);
  return `${won} You came ${ordinal(place)} with ${mine}.`;
}

/** What a round's twist does (R35), for the clock board. */
export const TWIST_TEXT: Readonly<Record<TwistEffect, string>> = {
  fast_clock: 'the price climbs faster',
  open_lid: 'each crate shows one of its items',
  damp_hold: 'every crate smells of damp',
  customs_duty: 'the winner pays 10% on top',
};
