/**
 * The soak test (#64): keeps bots signing and playing matches on a running
 * server for hours, two of them always signing as a pair at table B so the
 * regulars fill that table (R3). Every minute it reads the running
 * matches (`/auction-matches`, through `flagstone admin`) and the server's
 * memory, and at the end it stops the bots and waits for every match to
 * end.
 *
 *   node tools/soak.ts --url http://127.0.0.1:3000 --minutes 1440
 *
 * Run it where `flagstone admin` reaches the server (the game folder, or
 * the soak service in deploy/compose.yaml) and where the server's process
 * shows in /proc. Fails (exit 1) if a match stays in one phase for
 * --stuck minutes, more than 12 hall copies run, memory grows more than
 * 20% from the first sample after --warmup minutes to the end, or a match
 * is left over. Writes data/soak/<label>.json and .md.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { crowd } from './lib/crowd.ts';

const { values } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://127.0.0.1:3000' },
    bots: { type: 'string', default: '40' },
    minutes: { type: 'string', default: '1440' },
    warmup: { type: 'string', default: '30' },
    stuck: { type: 'string', default: '10' },
    every: { type: 'string', default: '60' },
    pid: { type: 'string' },
    label: { type: 'string', default: 'soak' },
  },
});
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const flagstone = join('node_modules', '@flagstone-engine', 'cli', 'dist', 'bin.js');
const say = (line: string) => console.log(`[${new Date().toISOString().slice(0, 19)}] ${line}`);

/** The server process: --pid, else the first process running `bin.js start` or `bin.js dev`. */
const serverPid = (): number | undefined => {
  if (values.pid !== undefined) return Number(values.pid);
  for (const d of readdirSync('/proc')) {
    if (!/^\d+$/.test(d) || Number(d) === process.pid) continue;
    try {
      const cmd = readFileSync(`/proc/${d}/cmdline`, 'utf8').split('\0');
      if (cmd.some((c) => c.endsWith('bin.js')) && (cmd.includes('start') || cmd.includes('dev'))) return Number(d);
    } catch {}
  }
  return undefined;
};
const pid = serverPid();
const rssMb = (): number | null => {
  try {
    return Math.round(Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1]) / 1024);
  } catch {
    return null;
  }
};

interface MatchLine {
  key: string;
  state: string;
}
/** `/auction-matches`: "N of 12 hall copies in use." then "match-3 (table A): clock, round 2 lot 3, since tick ...; seats". */
const matches = (): { inUse: number; list: MatchLine[] } => {
  const out = (JSON.parse(execFileSync(process.execPath, [flagstone, 'admin', 'auction-matches', '--dir', '.', '--json'], { encoding: 'utf8' })) as { output?: string; result?: { output?: string } });
  const text = out.output ?? out.result?.output ?? '';
  if (text.startsWith('No matches running')) return { inUse: 0, list: [] };
  const lines = text.split('\n');
  const list = lines.slice(1).map((l) => {
    const m = /^(\S+) \(table [AB]\): ([a-z_]+, round \d+ lot \d+)/.exec(l);
    return { key: m?.[1] ?? l, state: m?.[2] ?? l };
  });
  return { inUse: Number(/^(\d+) of/.exec(lines[0] ?? '')?.[1] ?? list.length), list };
};

say(`server pid ${pid ?? 'not found'}, ${rssMb() ?? '?'} MB; ${matches().inUse} matches running`);
const main = await crowd(values.url, Number(values.bots) - 2, 'soak', [0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15]);
const pair = await crowd(values.url, 2, 'pair', [8, 9]);
say(`${Number(values.bots)} bots playing`);

const started = Date.now();
const end = started + Number(values.minutes) * 60_000;
const since = new Map<string, { state: string; at: number }>();
const problems: string[] = [];
const samples: { minute: number; rssMb: number | null; matches: number; seats: number }[] = [];
let baseline: number | null = null;
while (Date.now() < end) {
  await sleep(Number(values.every) * 1000);
  const minute = Math.round((Date.now() - started) / 60_000);
  let now: ReturnType<typeof matches>;
  try {
    now = matches();
  } catch (e) {
    problems.push(`minute ${minute}: /auction-matches failed: ${(e as Error).message.split('\n')[0]}`);
    continue;
  }
  if (now.inUse > 12) problems.push(`minute ${minute}: ${now.inUse} hall copies running (R4 allows 12)`);
  for (const m of now.list) {
    const was = since.get(m.key);
    if (was === undefined || was.state !== m.state) since.set(m.key, { state: m.state, at: Date.now() });
    else if (Date.now() - was.at > Number(values.stuck) * 60_000) {
      problems.push(`minute ${minute}: ${m.key} stuck in "${m.state}" for over ${values.stuck} minutes`);
      since.set(m.key, { state: m.state, at: Date.now() });
    }
  }
  for (const k of [...since.keys()]) if (!now.list.some((m) => m.key === k)) since.delete(k);
  const rss = rssMb();
  if (baseline === null && minute >= Number(values.warmup)) baseline = rss;
  samples.push({ minute, rssMb: rss, matches: now.inUse, seats: main.stats.matches + pair.stats.matches });
  say(`minute ${minute}: ${now.inUse} matches, ${rss ?? '?'} MB, ${main.stats.matches + pair.stats.matches} seats taken, ${main.stats.errors + pair.stats.errors} bot errors`);
}

await main.stop();
await pair.stop();
say('bots stopped; waiting for the matches to end (R30: 60 s with nobody connected)');
let left = matches();
for (let i = 0; i < 30 && left.inUse > 0; i++) {
  await sleep(10_000);
  left = matches();
}
if (left.inUse > 0) problems.push(`after the bots stopped: ${left.list.map((m) => `${m.key} (${m.state})`).join(', ')} still running`);
const last = samples.at(-1)?.rssMb ?? null;
const growth = baseline === null || last === null ? null : Math.round(((last - baseline) / baseline) * 1000) / 10;
if (growth !== null && growth > 20) problems.push(`memory grew ${growth}% (${baseline} MB at minute ${values.warmup} to ${last} MB)`);

const summary = { minutes: Number(values.minutes), bots: Number(values.bots), baselineMb: baseline, lastMb: last, growthPercent: growth, peakMatches: Math.max(0, ...samples.map((s) => s.matches)), seats: main.stats.matches + pair.stats.matches, problems, samples };
const step = Math.max(1, Math.floor(samples.length / 24));
const md = [
  `${summary.bots} bots for ${summary.minutes} minutes: ${summary.seats} seats taken, at most ${summary.peakMatches} matches at once, memory ${baseline ?? '?'} MB at minute ${values.warmup} and ${last ?? '?'} MB at the end (${growth ?? '?'}%). ${problems.length === 0 ? 'No problems: no match stuck, never over 12 hall copies, nothing left over.' : `Problems:\n\n${problems.map((p) => `- ${p}`).join('\n')}`}`,
  '',
  '| Minute | Matches | Memory MB | Seats taken |',
  '|---:|---:|---:|---:|',
  ...samples.filter((_, i) => i % step === 0 || i === samples.length - 1).map((s) => `| ${s.minute} | ${s.matches} | ${s.rssMb ?? '?'} | ${s.seats} |`),
  '',
].join('\n');
mkdirSync(join('data', 'soak'), { recursive: true });
writeFileSync(join('data', 'soak', `${values.label}.json`), `${JSON.stringify(summary, null, 2)}\n`);
writeFileSync(join('data', 'soak', `${values.label}.md`), md);
console.log(md);
process.exit(problems.length === 0 ? 0 : 1);
