/**
 * The balance runner's summary (#59), with no imports so that
 * tools/balance.ts can load it with plain Node.
 */

/** One seat's result: its strategy (or the regular's name) and its final coin. */
export interface SeatResult {
  strategy: string;
  coin: number;
  won: boolean;
  /** Whole sets sold to the collector (R34) and the coin they paid. */
  sets?: number;
  setCoin?: number;
}
/** One match's result. */
export interface BalanceMatch {
  seed: number;
  seats: SeatResult[];
  lots: number;
  passed: number;
}

const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  if (s.length === 0) return 0;
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2);
};
const percentile = (xs: readonly number[], p: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length === 0 ? 0 : s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]!;
};

/** The numbers the balance targets (docs/design.md, #60) are checked against. */
export interface BalanceSummary {
  matches: number;
  /** Per strategy (regulars grouped as "regular"): seats played, matches won (ties count for each), win rate, average and median coin. */
  strategies: { strategy: string; seats: number; wins: number; winRate: number; average: number; median: number }[];
  /** Median of each match's highest final coin. */
  medianWinnerCoin: number;
  /** Median of each match's highest minus lowest final coin. */
  medianSpread: number;
  /** 10th and 90th percentile of every seat's final coin. */
  p10: number;
  p90: number;
  lots: number;
  passed: number;
  /** Whole sets sold and the coin they paid. */
  sets: number;
  setCoin: number;
}

/** Sums up balance matches (#59). */
export function summarize(matches: readonly BalanceMatch[]): BalanceSummary {
  const groups = new Map<string, SeatResult[]>();
  for (const m of matches)
    for (const s of m.seats) {
      const key = s.strategy.startsWith('regular') ? 'regular' : s.strategy;
      groups.set(key, [...(groups.get(key) ?? []), s]);
    }
  const all = matches.flatMap((m) => m.seats.map((s) => s.coin));
  return {
    matches: matches.length,
    strategies: [...groups]
      .map(([strategy, seats]) => {
        // A strategy can hold two seats in one match: a match counts once as a win.
        const played = new Set(matches.filter((m) => m.seats.some((s) => (s.strategy.startsWith('regular') ? 'regular' : s.strategy) === strategy)).map((m) => m.seed));
        const wins = matches.filter((m) => m.seats.some((s) => s.won && (s.strategy.startsWith('regular') ? 'regular' : s.strategy) === strategy)).length;
        const coins = seats.map((s) => s.coin);
        return {
          strategy,
          seats: seats.length,
          wins,
          winRate: played.size === 0 ? 0 : wins / played.size,
          average: Math.round(coins.reduce((a, b) => a + b, 0) / coins.length),
          median: median(coins),
        };
      })
      .sort((a, b) => b.average - a.average),
    medianWinnerCoin: median(matches.map((m) => Math.max(...m.seats.map((s) => s.coin)))),
    medianSpread: median(matches.map((m) => Math.max(...m.seats.map((s) => s.coin)) - Math.min(...m.seats.map((s) => s.coin)))),
    p10: percentile(all, 10),
    p90: percentile(all, 90),
    lots: matches.reduce((n, m) => n + m.lots, 0),
    passed: matches.reduce((n, m) => n + m.passed, 0),
    sets: matches.reduce((n, m) => n + m.seats.reduce((k, s) => k + (s.sets ?? 0), 0), 0),
    setCoin: matches.reduce((n, m) => n + m.seats.reduce((k, s) => k + (s.setCoin ?? 0), 0), 0),
  };
}

/** The summary as a Markdown table and lines, for the runner's output and docs/balance.md. */
export function summaryMarkdown(title: string, s: BalanceSummary): string {
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  return [
    `### ${title}`,
    '',
    `${s.matches} matches. Median winner's coin ${s.medianWinnerCoin}; median spread (top minus bottom) ${s.medianSpread}; every seat's coin from ${s.p10} (10th percentile) to ${s.p90} (90th). Lots passed in: ${s.passed} of ${s.lots} (${pct(s.lots === 0 ? 0 : s.passed / s.lots)}). Sets sold: ${s.sets}, for ${s.setCoin} coin.`,
    '',
    '| Strategy | Seats | Matches won | Win rate | Average coin | Median coin |',
    '|---|---:|---:|---:|---:|---:|',
    ...s.strategies.map((r) => `| ${r.strategy} | ${r.seats} | ${r.wins} | ${pct(r.winRate)} | ${r.average} | ${r.median} |`),
    '',
  ].join('\n');
}
