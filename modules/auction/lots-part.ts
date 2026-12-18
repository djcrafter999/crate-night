import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type MapInstance, Name, Position, Sprite, Unsaved } from '@flagstone-engine/sim';
import { drawRound, hintsOf, type Lot, rollContents } from './lots.ts';
import type { MatchParts } from './match.ts';
import { type auctionModule, CrateTag, LotsEvent } from './shared.ts';

type Ctx = ServerContext<typeof auctionModule>;

/**
 * Lots (R8 to R12): at each Preview draw the round's lots, roll their
 * contents into server memory and put a crate with its hints on each
 * plinth. A lot's plinth crate leaves at its Call.
 */
export function lotsPart(ctx: Ctx, hall: MapInstance): MatchParts & { crateOf(lot: number): EntityId | undefined } {
  const inventory = ctx.use('inventory');
  const sizes = ctx.content('crate_size');
  const origins = ctx.content('origin');
  const draws = ctx.content('lot_draw');
  const plinths = ctx
    .placed('plinth_crate')
    .filter((p) => p.mapId === hall.mapId)
    .sort((a, b) => a.props.lot - b.props.lot);
  const crates = new Map<number, EntityId>();

  const clear = (): void => {
    for (const id of crates.values()) if (hall.entities.exists(id)) hall.entities.destroy(id);
    crates.clear();
  };

  const roll = (round: number): Lot[] => {
    const draw = draws.get('crate-night:lot_draw') ?? [...draws.values()][0];
    if (draw === undefined) throw new Error('No lot_draw content (content/lot_draw/lot_draw.json).');
    return drawRound(ctx.world.rng, draw, ctx.config.lotsPerRound).map((d, i) => {
      const size = sizes.get(d.size);
      const origin = origins.get(d.origin);
      if (size === undefined || origin === undefined) throw new Error(`lot_draw names ${d.size} or ${d.origin}, which do not exist.`);
      const contents = rollContents(ctx.world.rng, origin, size.rolls);
      return { origin: d.origin, contents, hints: hintsOf(inventory, round, i + 1, d.size, size, origin, contents) };
    });
  };

  return {
    crateOf: (lot) => crates.get(lot),
    entered(m, phase) {
      if (phase === 'preview') {
        clear();
        m.lots = roll(m.round);
        for (const lot of m.lots) {
          const at = plinths[lot.hints.lot - 1]?.entity;
          const size = sizes.get(lot.hints.sizeId);
          if (at === undefined || size === undefined) continue;
          const id = hall.entities.create();
          hall.entities.set(id, Unsaved, {});
          hall.entities.set(id, Position, { x: at.x, y: at.y, floor: at.floor, facing: 'south' });
          hall.entities.set(id, Sprite, { spriteId: size.sprite, animation: 'idle' });
          hall.entities.set(id, Name, { name: `Lot ${lot.hints.lot}: ${lot.hints.stencil}` });
          hall.entities.set(id, CrateTag, { ...lot.hints, where: 'plinth' });
          crates.set(lot.hints.lot, id);
        }
        const to = m.audience();
        if (to.length > 0) ctx.notify(LotsEvent, { round: m.round, lots: m.lots.map((l) => l.hints) }, to);
      }
      if (phase === 'call') {
        const id = crates.get(m.lot);
        if (id !== undefined && hall.entities.exists(id)) hall.entities.destroy(id);
        crates.delete(m.lot);
      }
    },
    ended: clear,
  };
}
