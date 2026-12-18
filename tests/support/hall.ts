import type { TestWorld } from '@flagstone-engine/testkit';

export type Bot = Awaited<ReturnType<TestWorld['bot']>>;

/** The signing pads of table A on the quay (content.md): x 8-15, y 8. */
export const SIGN_PADS = [8, 9, 10, 11, 12, 13, 14, 15].map((x) => ({ x, y: 8 }));
/** The signing pads of table B on the quay: x 24-31, y 8. */
export const SIGN_PADS_B = [24, 25, 26, 27, 28, 29, 30, 31].map((x) => ({ x, y: 8 }));

/** Bots named n1, n2, ... */
export async function bots(world: TestWorld, n: number, prefix = 'p'): Promise<Bot[]> {
  return world.bots(...Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`));
}

/**
 * Walks a bot onto signing pad i (0-based). A bot boxed in by the others at
 * the start position is first teleported next to the table.
 */
export async function sign(bot: Bot, i: number, world?: TestWorld, pads = SIGN_PADS): Promise<void> {
  const pad = pads[i];
  if (pad === undefined) throw new Error(`no pad ${i}`);
  // Up to the tile below the pad first, so the walk never crosses another pad.
  if ((await bot.moveTo(pad.x, pad.y + 1)).ok && (await bot.moveTo(pad.x, pad.y)).ok) return;
  if (world !== undefined) {
    world.command(`teleport ${bot.self().name} ${pad.x} ${pad.y + 2}`);
    await world.advance({ ticks: 2 });
    if ((await bot.moveTo(pad.x, pad.y)).ok) return;
  }
  throw new Error(`${bot.self().name} could not reach pad ${i}`);
}

/** Signs the bots at a quay table and advances until their match has started and they are in its hall copy. */
export async function startMatch(world: TestWorld, players: readonly Bot[], pads = SIGN_PADS): Promise<void> {
  for (const [i, b] of players.entries()) await sign(b, i, world, pads);
  const auction = world.server.modules.use('auction');
  const ids = players.map((b) => b.self().id);
  const mine = () => auction.matches().find((m) => m.seats.some((s) => ids.includes(s)));
  for (let i = 0; i < 2000 && mine() === undefined; i++) await world.advance({ ticks: 1 });
  if (mine() === undefined) throw new Error('the match did not start');
  await world.advance({ ticks: 2 });
}

/** Advances until the match is in a phase (and round and lot, if given). */
export async function untilPhase(world: TestWorld, phase: string, round?: number, lot?: number, maxTicks = 20_000): Promise<void> {
  const auction = world.server.modules.use('auction');
  for (let i = 0; i < maxTicks; i++) {
    const m = auction.match();
    if (m !== null && m.phase === phase && (round === undefined || m.round === round) && (lot === undefined || m.lot === lot)) return;
    await world.advance({ ticks: 1 });
  }
  throw new Error(`no ${phase} ${round ?? ''} ${lot ?? ''} within ${maxTicks} ticks`);
}

/** Advances to the Call of a lot, with the seats in their booths. */
export async function toCall(world: TestWorld, round: number, lot: number): Promise<void> {
  await untilPhase(world, 'call', round, lot);
  await world.advance({ ticks: 2 });
}

/** Steps bots up onto their pads (they stand on their booth's back tile). */
export async function stepOn(world: TestWorld, players: readonly Bot[]): Promise<void> {
  await Promise.all(players.map((b) => b.step('north')));
  await world.advance({ ticks: 1 });
}

/** Steps bots back off their pads. */
export async function stepOff(world: TestWorld, players: readonly Bot[]): Promise<void> {
  await Promise.all(players.map((b) => b.step('south')));
  await world.advance({ ticks: 1 });
}

export interface ClockData {
  round: number;
  lot: number;
  price: number;
  in: string[];
  out: string[];
  nextAt: number | null;
  result: 'sold' | 'passed' | null;
  winner: string | null;
}
/** The clock events a bot received for one lot. */
export function clockEvents(bot: Bot, round: number, lot: number): ClockData[] {
  return bot
    .events()
    .filter((e) => e.name === 'auction:clock')
    .map((e) => e.data as ClockData)
    .filter((d) => d.round === round && d.lot === lot);
}
