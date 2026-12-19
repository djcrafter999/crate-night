import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { type BalanceMatch, balanceGame, balanceMatch, summarize, summaryMarkdown } from './support/balance.ts';

/**
 * The balance runner (#59). In the normal suite it plays two short
 * smoke matches. `node tools/balance.mjs` runs it at scale: it sets
 * BALANCE_MATCHES, BALANCE_MIX (comma-separated strategy names, one per
 * seat), BALANCE_CONFIG (auction config entries to try), BALANCE_SEED (first seed), BALANCE_SHARD ("i/n": this process
 * plays seeds i, i+n, ...) and BALANCE_OUT (a JSON file for the results).
 */
const env = process.env;
const matches = Number(env.BALANCE_MATCHES ?? 2);
const mix = (env.BALANCE_MIX ?? 'never,inspect,regular,regular').split(',').map((s) => s.trim());
const first = Number(env.BALANCE_SEED ?? 1);
const [shard, shards] = (env.BALANCE_SHARD ?? '0/1').split('/').map(Number) as [number, number];

scenario(`balance: ${matches} matches of ${mix.join(', ')} (shard ${shard + 1} of ${shards})`, async (t) => {
  const game = balanceGame(mix, env.BALANCE_CONFIG);
  const results: BalanceMatch[] = [];
  for (let k = shard; k < matches; k += shards) results.push(await balanceMatch(t, game, first + k, mix));
  if (env.BALANCE_OUT !== undefined) {
    mkdirSync(dirname(env.BALANCE_OUT), { recursive: true });
    writeFileSync(env.BALANCE_OUT, `${JSON.stringify(results)}\n`);
  } else console.log(summaryMarkdown(mix.join(', '), summarize(results)));
  // Every seat of every match is counted, and every match has a winner.
  for (const r of results) {
    expect(r.seats.length, `seed ${r.seed}`).toBe(mix.length);
    expect(r.seats.some((s) => s.won), `seed ${r.seed}`).toBe(true);
    expect(r.lots, `seed ${r.seed}`).toBeGreaterThan(0);
  }
}, 3_600_000);
