/**
 * The balance runner (#59): plays N bot matches on simulated time, split
 * over parallel `flagstone test` processes, and prints a summary.
 *
 *   node tools/balance.ts --matches 200 --mix never,inspect,sets,ev
 *   node tools/balance.ts --matches 100 --mix inspect,sets,regular,regular --label regulars
 *   node tools/balance.ts --matches 100 --config 'stake: 200' --label stake200
 *
 * Strategies: never, ev, inspect, cautious, ev90, inspect90, sets, fixed40, and regular (a
 * seat left for the regulars, R3: 2 or 3 bots in a 4-seat mix). Results go
 * to data/balance/<label>.json and .md (data/ is not committed).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { type BalanceMatch, summarize, summaryMarkdown } from '../tests/support/balance-summary.ts';

const { values } = parseArgs({
  options: {
    matches: { type: 'string', default: '200' },
    mix: { type: 'string', default: 'never,inspect,sets,ev' },
    seed: { type: 'string', default: '1' },
    shards: { type: 'string', default: String(Math.max(1, availableParallelism())) },
    label: { type: 'string' },
    config: { type: 'string', default: '' },
  },
});
const matches = Number(values.matches);
const shards = Math.min(matches, Number(values.shards));
const label = values.label ?? values.mix.replaceAll(',', '-');
const dir = join('data', 'balance');
mkdirSync(dir, { recursive: true });
const started = performance.now();

const runShard = (i: number): Promise<BalanceMatch[]> =>
  new Promise((resolve, reject) => {
    const out = join(dir, `${label}.shard${i}.json`);
    const child = spawn('npx', ['flagstone', 'test', 'tests/balance.test.ts', '--no-typecheck'], {
      stdio: ['ignore', 'ignore', 'inherit'],
      env: { ...process.env, BALANCE_MATCHES: String(matches), BALANCE_MIX: values.mix, BALANCE_CONFIG: values.config, BALANCE_SEED: values.seed, BALANCE_SHARD: `${i}/${shards}`, BALANCE_OUT: out },
    });
    child.on('exit', (code) => (code === 0 ? resolve(JSON.parse(readFileSync(out, 'utf8')) as BalanceMatch[]) : reject(new Error(`shard ${i} failed (exit ${code}); run it alone: BALANCE_SHARD=${i}/${shards} npx flagstone test balance`))));
  });

const results = (await Promise.all(Array.from({ length: shards }, (_, i) => runShard(i)))).flat().sort((a, b) => a.seed - b.seed);
const seconds = Math.round((performance.now() - started) / 1000);
const md = `${summaryMarkdown(`${values.mix}${values.config === '' ? '' : ` with { ${values.config} }`} (seeds ${values.seed} to ${Number(values.seed) + matches - 1})`, summarize(results))}\n_${results.length} matches in ${seconds} s over ${shards} processes._\n`;
writeFileSync(join(dir, `${label}.json`), `${JSON.stringify(results)}\n`);
writeFileSync(join(dir, `${label}.md`), md);
console.log(md);
