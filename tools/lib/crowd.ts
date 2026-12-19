/**
 * A crowd of bots for the load and soak tests (#61, #64): each connects
 * over a real WebSocket, signs at a quay table, steps onto its pad for
 * every lot and off once the price passes a ceiling it picked, places
 * some sealed bids, chats now and then, and signs again after Closing.
 */
import { type Bot, connectBot } from '@flagstone-engine/bots';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Signing pads: table A x 8-15, table B x 24-31, on y 8 (docs/content.md). */
const PADS = [...[8, 9, 10, 11, 12, 13, 14, 15], ...[24, 25, 26, 27, 28, 29, 30, 31]].map((x) => ({ x, y: 8 }));

/** One bot's night after night: sign at a pad, then in the hall step onto the pad for lots and off past a price it picked. */
async function play(bot: Bot, n: number, stats: CrowdStats, live: () => boolean, pads: readonly number[]): Promise<void> {
  let ceiling = 0;
  let lastLot = '';
  let tries = 0;
  while (live()) {
    try {
      if (bot.received.length > 4000) bot.received.splice(0, bot.received.length - 1000);
      if (bot.mapId() === 'crate-night:quay') {
        const pad = PADS[pads[(n + tries++) % pads.length]!]!;
        stats.signs++;
        await bot.moveTo(pad.x, pad.y + 1);
        await bot.moveTo(pad.x, pad.y);
        const until = Date.now() + 120_000;
        while (live() && bot.mapId() === 'crate-night:quay' && Date.now() < until) await sleep(1000);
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

export interface CrowdStats {
  /** Seats taken (a bot that got into a hall). */
  matches: number;
  signs: number;
  steps: number;
  errors: number;
}

/**
 * Connects `count` bots named `<prefix>1` and up to the server at `url`
 * and starts them playing; `stop()` ends their loops and closes them.
 * `pads` are the signing pads they use, 0 to 7 at table A and 8 to 15 at
 * table B (default all).
 */
export async function crowd(url: string, count: number, prefix = 'load', pads: readonly number[] = PADS.map((_, i) => i)): Promise<{ bots: Bot[]; stats: CrowdStats; stop(): Promise<void> }> {
  const stats: CrowdStats = { matches: 0, signs: 0, steps: 0, errors: 0 };
  let stopping = false;
  // Register every account first: connectBot tries a login before it registers, and 20 failed logins from one address lock it out (server.loginLimit).
  for (let i = 0; i < count; i++) {
    const name = `${prefix}${i + 1}`;
    const res = await fetch(`${url}/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: name, password: `bot-${name}-password` }) });
    if (!res.ok && res.status !== 409) console.log(`register ${name}: ${res.status} ${await res.text()}`);
  }
  const bots: Bot[] = [];
  for (let i = 0; i < count; i++) {
    bots.push(await connectBot(url, { name: `${prefix}${i + 1}` }));
    if (i % 8 === 7) await sleep(500);
  }
  const runs = bots.map((b, i) => play(b, i, stats, () => !stopping, pads));
  return {
    bots,
    stats,
    async stop() {
      stopping = true;
      await Promise.race([Promise.all(runs), sleep(5000)]);
      for (const b of bots) b.close();
    },
  };
}
