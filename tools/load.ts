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
import { type Bot, connectBot } from '@flagstone-engine/bots';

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

// The server: the dev server with an in-memory database, no file watching, on `cores`.
const server: ChildProcess = spawn('taskset', ['-c', values.cores, process.execPath, flagstone, 'dev', '.', '--port', values.port, '--db', ':memory:', '--no-watch'], {
  stdio: ['ignore', 'pipe', 'inherit'],
});
server.stdout!.on('data', (d: Buffer) => {
  const line = d.toString();
  for (const l of line.split('\n')) if (/slow ticks|error/i.test(l)) console.log(`[server] ${l}`);
});
for (let i = 0; ; i++) {
  if (i > 240) throw new Error('the dev server did not start');
  try {
    if ((await fetch(`${url}/health`)).ok) break;
  } catch {}
  await sleep(500);
}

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

/** Signing pads: table A x 8-15, table B x 24-31, on y 8 (docs/content.md). */
const PADS = [...[8, 9, 10, 11, 12, 13, 14, 15], ...[24, 25, 26, 27, 28, 29, 30, 31]].map((x) => ({ x, y: 8 }));
const stats = { matches: 0, signs: 0, steps: 0, errors: 0 };
let stopping = false;

/** One bot's night after night: sign at a pad, then in the hall step onto the pad for lots and off past a price it picked. */
async function play(bot: Bot, n: number): Promise<void> {
  let ceiling = 0;
  let lastLot = '';
  while (!stopping) {
    try {
      if (bot.received.length > 4000) bot.received.splice(0, bot.received.length - 1000);
      if (bot.mapId() === 'crate-night:quay') {
        const pad = PADS[(n + stats.signs) % PADS.length]!;
        stats.signs++;
        await bot.moveTo(pad.x, pad.y + 1);
        await bot.moveTo(pad.x, pad.y);
        const until = Date.now() + 120_000;
        while (!stopping && bot.mapId() === 'crate-night:quay' && Date.now() < until) await sleep(1000);
        if (bot.mapId() === 'crate-night:quay') await bot.step('south');
        else stats.matches++;
        continue;
      }
      const phase = bot
        .events()
        .filter((e) => e.name === 'auction:phase')
        .at(-1)?.data as { phase: string; round: number; lot: number } | undefined;
      const me = bot.self();
      if (phase !== undefined) {
        const key = `${phase.round}/${phase.lot}`;
        if (key !== lastLot) {
          lastLot = key;
          if (n % 24 === 0) await bot.say(`Lot ${phase.lot}, anyone?`);
          ceiling = 20 + ((n * 37 + phase.round * 11 + phase.lot * 7) % 160);
        }
        if (phase.phase === 'call' && me.y === 10 && !me.moving) {
          await bot.step('north');
          stats.steps++;
        }
        if (phase.phase === 'clock' && me.y === 9 && !me.moving) {
          const clock = bot
            .events()
            .filter((e) => e.name === 'auction:clock')
            .at(-1)?.data as { price: number } | undefined;
          if (clock !== undefined && clock.price > ceiling) await bot.step('south');
        }
        if ((phase.phase === 'reveal' || phase.phase === 'sell_break') && me.y === 9 && !me.moving) await bot.step('south');
        if (phase.phase === 'sealed_bid' && n % 3 === 0) await bot.intent('auction:bid', { amount: 20 + (n % 40) });
      }
      await sleep(250);
    } catch {
      stats.errors++;
      await sleep(1000);
    }
  }
}

// Register every account first: connectBot tries a login before it registers, and 20 failed logins from one address lock it out (server.loginLimit).
for (let i = 0; i < BOTS; i++) {
  const name = `load${i + 1}`;
  const res = await fetch(`${url}/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: name, password: `bot-${name}-password` }) });
  if (!res.ok && res.status !== 409) console.log(`register ${name}: ${res.status} ${await res.text()}`);
}
const bots: Bot[] = [];
for (let i = 0; i < BOTS; i++) {
  bots.push(await connectBot(url, { name: `load${i + 1}` }));
  if (i % 8 === 7) await sleep(500);
}
const runs = bots.map((b, i) => play(b, i));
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
stopping = true;
await Promise.race([Promise.all(runs), sleep(5000)]);
for (const b of bots) b.close();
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
