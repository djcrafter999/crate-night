import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type MapInstance, Name, Position, Sprite, Unsaved } from '@flagstone-engine/sim';
import { drawRound, hintsOf, type Lot, rollContents, rollQuiet } from './lots.ts';
import type { MatchParts } from './match.ts';
import { type auctionModule, CrateTag, LotsEvent, type TwistEffect } from './shared.ts';

type Ctx = ServerContext<typeof auctionModule>;

/**
 * Lots (R8 to R12): at each Preview draw the round's lots, roll their
 * contents into server memory and put a crate with its hints on each
 * plinth. A lot's plinth crate leaves at its Call.
 */
export function lotsPart(ctx: Ctx, hall: MapInstance): MatchParts & { crateOf(lot: number): EntityId | undefined; hasLastLot(): boolean } {
  const inventory = ctx.use('inventory');
  const sizes = ctx.content('crate_size');
  const origins = ctx.content('origin');
  const draws = ctx.content('lot_draw');
  const plinths = ctx
    .placed('plinth_crate')
    .filter((p) => p.mapId === hall.mapId)
    .sort((a, b) => a.props.lot - b.props.lot);
  const quiet = [...ctx.content('quiet_crate').values()][0];
  const stand = ctx.placed('last_lot_stand').find((p) => p.mapId === hall.mapId)?.entity;
  const crates = new Map<number, EntityId>();

  const clear = (): void => {
    for (const id of crates.values()) if (hall.entities.exists(id)) hall.entities.destroy(id);
    crates.clear();
  };

  /** R35: a Damp Hold round hides every smell; an Open Lid round names one item drawn from each lot's contents. */
  const twisted = (lot: Lot, effect: TwistEffect | null): Lot => {
    if (effect === 'damp_hold') return { ...lot, hints: { ...lot.hints, smell: 'damp' } };
    if (effect === 'open_lid') {
      const items = [...lot.contents.keys()];
      const item = items[ctx.world.rng.int(0, items.length - 1)];
      if (item !== undefined) return { ...lot, hints: { ...lot.hints, peek: inventory.item(item)?.name ?? item } };
    }
    return lot;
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

  /** Puts a lot's crate, with its hints, on a plinth or stand. */
  const place = (lot: Lot, at: { x: number; y: number; floor: number } | undefined, name: string): void => {
    const size = sizes.get(lot.hints.sizeId);
    if (at === undefined || size === undefined) return;
    const id = hall.entities.create();
    hall.entities.set(id, Unsaved, {});
    hall.entities.set(id, Position, { x: at.x, y: at.y, floor: at.floor, facing: 'south' });
    hall.entities.set(id, Sprite, { spriteId: size.sprite, animation: 'idle' });
    hall.entities.set(id, Name, { name });
    hall.entities.set(id, CrateTag, { ...lot.hints, where: 'plinth' });
    crates.set(lot.hints.lot, id);
  };

  return {
    crateOf: (lot) => crates.get(lot),
    /** Whether the game has a Quiet Crate for the Last Lot (R28). */
    hasLastLot: () => quiet !== undefined && sizes.has(quiet.size),
    arrived(m, entity) {
      if (m.lots.length > 0 && m.round > 0) ctx.notify(LotsEvent, { round: m.round, lots: m.lots.map((l) => l.hints) }, [entity]);
    },
    entered(m, phase) {
      if (phase === 'last_preview' && quiet !== undefined) {
        clear();
        const size = sizes.get(quiet.size);
        if (size === undefined) throw new Error(`quiet_crate names the size ${quiet.size}, which does not exist.`);
        m.lots = [rollQuiet(inventory, ctx.world.rng, m.round, quiet, quiet.size, size)];
        place(m.lots[0]!, stand, quiet.name);
        const to = m.audience();
        if (to.length > 0) ctx.notify(LotsEvent, { round: m.round, lots: m.lots.map((l) => l.hints) }, to);
      }
      if (phase === 'preview') {
        clear();
        m.lots = roll(m.round).map((lot) => twisted(lot, m.twistEffect()));
        for (const lot of m.lots) place(lot, plinths[lot.hints.lot - 1]?.entity, `Lot ${lot.hints.lot}: ${lot.hints.stencil}`);
        const to = m.audience();
        if (to.length > 0) ctx.notify(LotsEvent, { round: m.round, lots: m.lots.map((l) => l.hints) }, to);
      }
      if (phase === 'last_call') clear();
      if (phase === 'call' || phase === 'sealed_bid') {
        const id = crates.get(m.lot);
        if (id !== undefined && hall.entities.exists(id)) hall.entities.destroy(id);
        crates.delete(m.lot);
      }
    },
    ended: clear,
  };
}
