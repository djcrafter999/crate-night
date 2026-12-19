/**
 * The live smoke test (#62): four bots log in to a running server, sign
 * at table A on the quay and play one whole match to Closing.
 *
 *   node tools/smoke.ts --url https://play.example.com
 *
 * Exits 0 once every bot has seen Closing and is back on the quay, 1 on
 * a failure or after --minutes (default 25). Accounts are smoke1 to
 * smoke4 (registered on the first run).
 */
import { parseArgs } from 'node:util';
import { type Bot, connectBot } from '@flagstone-engine/bots';

const { values } = parseArgs({
  options: {
    url: { type: 'string', default: 'http://127.0.0.1:3000' },
    minutes: { type: 'string', default: '25' },
    prefix: { type: 'string', default: 'smoke' },
  },
});
const url = values.url.replace(/\/$/, '');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const say = (line: string) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${line}`);
const deadline = Date.now() + Number(values.minutes) * 60_000;
const fail = (why: string): never => {
  say(`FAILED: ${why}`);
  process.exit(1);
};

const health = (await (await fetch(`${url}/health`)).json()) as { ok: boolean; game: string; mode: string };
if (!health.ok || health.game !== 'crate-night') fail(`unexpected /health: ${JSON.stringify(health)}`);
say(`${url}: ${health.game}, ${health.mode} mode`);

const bots: Bot[] = [];
for (let i = 1; i <= 4; i++) {
  const name = `${values.prefix}${i}`;
  // Register first: connectBot logs in before it registers, and failed logins count against the address.
  await fetch(`${url}/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: name, password: `bot-${name}-password` }) });
  bots.push(await connectBot(url, { name }));
}
say(`4 bots connected: ${bots.map((b) => b.name).join(', ')}`);

// Table A's pads are x 8 to 15 on y 8 (docs/content.md); each bot takes its own.
await Promise.all(
  bots.map(async (b, i) => {
    if (b.mapId() !== 'crate-night:quay') fail(`${b.name} logged in on ${b.mapId()}`);
    const x = 8 + i;
    if (!(await b.moveTo(x, 9)).ok || !(await b.moveTo(x, 8)).ok) fail(`${b.name} could not reach pad ${x}`);
  }),
);
say('signed at table A');

const seen = new Set<string>();
const phaseOf = (b: Bot) => (b.events().filter((e) => e.name === 'auction:phase').at(-1)?.data as { phase: string; round: number; lot: number } | undefined);
while (Date.now() < deadline) {
  const p = phaseOf(bots[0]!);
  const label = p === undefined ? `on ${bots[0]!.mapId()}` : `${p.phase} round ${p.round} lot ${p.lot}`;
  if (!seen.has(label)) {
    seen.add(label);
    say(label);
  }
  // Bot 1 steps onto its pad for every lot and off at 40, so lots sell.
  const me = bots[0]!.self();
  if (p?.phase === 'call' && me.y === 10 && !me.moving) await bots[0]!.step('north');
  if (p?.phase === 'clock' && me.y === 9 && !me.moving) {
    const c = bots[0]!.events().filter((e) => e.name === 'auction:clock').at(-1)?.data as { price: number } | undefined;
    if (c !== undefined && c.price > 40) await bots[0]!.step('south');
  }
  const closed = bots.every((b) => b.events().some((e) => e.name === 'auction:closing'));
  if (closed && bots.every((b) => b.mapId() === 'crate-night:quay')) {
    const c = bots[0]!.events().find((e) => e.name === 'auction:closing')!.data as { winners: string[]; standings: { name: string; coin: number }[] };
    say(`Closing: ${c.standings.map((s) => `${s.name} ${s.coin}`).join(', ')}; winners ${c.winners.join(', ')}. All four are back on the quay.`);
    for (const b of bots) b.close();
    process.exit(0);
  }
  await sleep(250);
}
fail(`no Closing within ${values.minutes} minutes (last: ${[...seen].at(-1)})`);
