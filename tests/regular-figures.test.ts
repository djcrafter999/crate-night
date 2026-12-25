import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { game } from './support/game-copy.ts';
import { type Bot, bots, startMatch, untilPhase } from './support/hall.ts';

const NAMES = ['Old Pell', 'Nan Rook'];
/** Whether a figure has the pad glow, as a bot's browser sees it. */
const glows = (bot: Bot, name: string): boolean => ((bot.find(name)?.components['particles:emitters'] as { ids: string[] } | undefined)?.ids ?? []).includes('crate-night:p_pad_glow');

scenario('R32: a regular\'s figure steps between its pad and back tile as one entity, seen by everyone, and frees the tile it leaves', async (t) => {
  const world = await t.startGame(game, { seed: 1 });
  const auction = world.server.modules.use('auction');
  const humans = await bots(world, 2);
  await startMatch(world, humans);
  const hall = world.server.world.instanceOf(humans[0]!.self().id as EntityId)!;
  await world.advance({ ticks: 2 });
  const first = new Map(NAMES.map((n) => [n, humans[0]!.find(n)!.id]));
  let onPad = 0;
  let steppedBack = 0;
  let glowed = 0;
  /** Ticks in a row a figure on its back tile still had the glow: the clock takes it off on the next tick. */
  const late = new Map<string, number>();
  const last = new Map<string, number>();
  await untilPhase(world, 'call', 1, 1);
  // The first round: figures step up at each Call and back on the clock or at the Reveal.
  while (auction.match()!.phase !== 'sell_break') {
    await world.advance({ ticks: 1 });
    for (const [i, name] of NAMES.entries()) {
      const x = 18 + 2 * i;
      for (const h of humans) {
        const fig = h.find(name);
        expect(fig, name).toBeDefined();
        expect([fig!.id, fig!.x]).toEqual([first.get(name), x]);
        expect([9, 10]).toContain(fig!.y);
        if (fig!.y === 9 && glows(h, name)) glowed++;
        const key = `${h.self().name} ${name}`;
        late.set(key, fig!.y === 10 && glows(h, name) ? (late.get(key) ?? 0) + 1 : 0);
        expect(late.get(key), `${name} keeps glowing off its pad`).toBeLessThanOrEqual(1);
      }
      const { y } = humans[0]!.find(name)!;
      expect([hall.isOccupied(x, 9, 0), hall.isOccupied(x, 10, 0)]).toEqual([y === 9, y === 10]);
      if (last.get(name) === 10 && y === 9) onPad++;
      if (last.get(name) === 9 && y === 10) steppedBack++;
      last.set(name, y);
    }
  }
  expect(glowed).toBeGreaterThan(0);
  expect(onPad).toBeGreaterThan(1);
  expect(steppedBack).toBeGreaterThan(1);
}, 60_000);
