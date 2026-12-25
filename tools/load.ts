/**
 * The load test (#61): starts the game's dev server pinned to two CPU
 * cores, connects bots over real WebSockets that sign at the quay tables
 * and play match after match, and samples the server's tick times
 * (`flagstone inspect ticks`), its memory and its hall copies.
 *
 *   node tools/load.ts --bots 96 --minutes 20
 *
 * Prints a summary and writes data/load/<label>.json and .md (data/ is
 * not committed). Needs Linux (`taskset`, /proc) for the core pinning and
 * the memory reading.
 */
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { crowd } from './lib/crowd.ts';

const { values } = parseArgs({
  options: {
    bots: { type: 'string', default: '96' },
    minutes: { type: 'string', default: '20' },
    port: { type: 'string', default: '3901' },
    cores: { type: 'string', default: '0,1' },
    label: { type: 'string', default: 'load' },
  },
});
const BOTS = Number(values.bots);
const MS = Number(values.minutes) * 60_000;
const url = `http://127.0.0.1:${values.port}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const flagstone = join('node_modules', '@flagstone-engine', 'cli', 'dist', 'bin.js');

/** Starts the dev server with an in-memory database, no file watching, on `cores`, with the allocator setting of the deploy files, and waits until it answers. */
const startServer = async (): Promise<ChildProcess> => {
  const child = spawn('taskset', ['-c', values.cores, process.execPath, flagstone, 'dev', '.', '--port', values.port, '--db', ':memory:', '--no-watch'], {
    stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, MALLOC_MMAP_THRESHOLD_: '1048576' },
  });
  child.stdout!.on('data', (d: Buffer) => {
    const line = d.toString();
    for (const l of line.split('\n')) if (/slow ticks|error/i.test(l)) console.log(`[server] ${l}`);
  });
  for (let i = 0; ; i++) {
    if (i > 240) throw new Error('the dev server did not start');
    try {
      if ((await fetch(`${url}/health`)).ok) return child;
    } catch {}
    await sleep(500);
  }
};
// The first start may build the browser client in the server's process, which then keeps about 200 MB that the production server never uses. Measure a second start.
const first = await startServer();
const stopped = new Promise((r) => first.once('exit', r));
first.kill('SIGTERM');
await stopped;
const server = await startServer();

/** Resident memory of the server process and its children, in MB. */
const rssMb = (): number => {
  const pids = [server.pid!];
  for (let i = 0; i < pids.length; i++) {
    try {
      for (const c of readFileSync(`/proc/${pids[i]}/task/${pids[i]}/children`, 'utf8').trim().split(/\s+/)) if (c !== '') pids.push(Number(c));
    } catch {}
  }
  let kb = 0;
  for (const pid of pids) {
    try {
      kb += Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? 0);
    } catch {}
  }
  return Math.round(kb / 1024);
};
const inspect = (what: string): unknown => (JSON.parse(execFileSync(process.execPath, [flagstone, 'inspect', what, '--dir', '.', '--json'], { encoding: 'utf8' })) as { result: unknown }).result;

const { stats, stop } = await crowd(url, BOTS);
const started = Date.now();
const samples: { minute: number; p50: number; p95: number; p99: number; max: number; rssMb: number; halls: number; players: number }[] = [];
while (Date.now() - started < MS) {
  await sleep(30_000);
  const t = inspect('ticks') as { p50: number; p95: number; p99: number; max: number };
  const instances = inspect('instances') as { mapId: string; instance: string }[];
  const health = (await (await fetch(`${url}/health`)).json()) as { players: number };
  const s = { minute: Math.round((Date.now() - started) / 6000) / 10, p50: t.p50, p95: t.p95, p99: t.p99, max: t.max, rssMb: rssMb(), halls: instances.filter((i) => i.mapId === 'crate-night:hall' && i.instance !== 'shared').length, players: health.players };
  samples.push(s);
  console.log(JSON.stringify({ ...s, ...stats }));
}
await stop();
server.kill('SIGTERM');

const worst = (k: 'p99' | 'max' | 'rssMb' | 'halls') => Math.max(...samples.map((s) => s[k]));
const summary = {
  bots: BOTS,
  minutes: Number(values.minutes),
  cores: values.cores,
  worstP99: worst('p99'),
  worstMax: worst('max'),
  peakRssMb: worst('rssMb'),
  peakHalls: worst('halls'),
  ...stats,
  samples,
};
const md = [
  `${BOTS} bots for ${values.minutes} minutes, server on cores ${values.cores}: tick p99 at most ${summary.worstP99} ms (slowest tick ${summary.worstMax} ms), memory at most ${summary.peakRssMb} MB, up to ${summary.peakHalls} hall copies at once; ${stats.matches} seats taken.`,
  '',
  '| Minute | Halls | Players | Tick p50 | p95 | p99 | Max | Memory MB |',
  '|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...samples.map((s) => `| ${s.minute} | ${s.halls} | ${s.players} | ${s.p50} | ${s.p95} | ${s.p99} | ${s.max} | ${s.rssMb} |`),
  '',
].join('\n');
mkdirSync(join('data', 'load'), { recursive: true });
writeFileSync(join('data', 'load', `${values.label}.json`), `${JSON.stringify(summary, null, 2)}\n`);
writeFileSync(join('data', 'load', `${values.label}.md`), md);
console.log(md);
process.exit(0);
