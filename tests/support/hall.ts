import type { TestWorld } from '@flagstone-engine/testkit';

export type Bot = Awaited<ReturnType<TestWorld['bot']>>;

/** The signing pads of the hall (content.md): x 18-25, y 27. */
export const SIGN_PADS = [18, 19, 20, 21, 22, 23, 24, 25].map((x) => ({ x, y: 27 }));

/** Bots named n1, n2, ... */
export async function bots(world: TestWorld, n: number, prefix = 'p'): Promise<Bot[]> {
  return world.bots(...Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`));
}

/**
 * Walks a bot onto signing pad i (0-based). A bot boxed in by the others at
 * the start position is first teleported next to the table.
 */
export async function sign(bot: Bot, i: number, world?: TestWorld): Promise<void> {
  const pad = SIGN_PADS[i];
  if (pad === undefined) throw new Error(`no pad ${i}`);
  if ((await bot.moveTo(pad.x, pad.y)).ok) return;
  if (world !== undefined) {
    world.command(`teleport ${bot.self().name} ${pad.x} ${pad.y + 2}`);
    await world.advance({ ticks: 2 });
    if ((await bot.moveTo(pad.x, pad.y)).ok) return;
  }
  throw new Error(`${bot.self().name} could not reach pad ${i}`);
}

/** Signs the first four (or all) bots and advances until the match has started. */
export async function startMatch(world: TestWorld, players: readonly Bot[]): Promise<void> {
  for (const [i, b] of players.entries()) await sign(b, i, world);
  const auction = world.server.modules.use('auction');
  for (let i = 0; i < 2000 && auction.match() === null; i++) await world.advance({ ticks: 1 });
  if (auction.match() === null) throw new Error('the match did not start');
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
