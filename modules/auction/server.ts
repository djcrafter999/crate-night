import type {} from '@flagstone-engine/chat/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type { EntityId, MapId } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import { ItemSold } from '@flagstone-engine/shops/shared';
import { defineSystem, PlayerControlled } from '@flagstone-engine/sim';
import { boothsPart } from './booths.ts';
import { clockPart } from './clock.ts';
import { countersPart } from './counters.ts';
import { figures } from './figures.ts';
import { BURSTS, CROWD, effects } from './fx.ts';
import { inspectPart } from './inspect.ts';
import { expectedValue } from './lots.ts';
import { lotsPart } from './lots-part.ts';
import { Match } from './match.ts';
import { paymentPart } from './payment.ts';
import { names, revealPart } from './reveal.ts';
import { type AuctionApi, auctionModule } from './shared.ts';
import { sealedPart } from './sealed.ts';
import { signingTable } from './table.ts';

const HALL = 'crate-night:hall' as MapId;
/** Where seats go after Closing in M1 and M2: the gathering spot (content.md). */
const GATHERING = { x: 21, y: 24 };

/** The auction module's server part: matches, lots, the clock, selling (README.md). */
export const auction = defineServer(auctionModule, (ctx): AuctionApi => {
  const { world } = ctx;
  const chat = ctx.use('chat');
  const figs = figures(ctx, chat);

  const hall = world.instance(HALL);
  if (hall === undefined) throw new Error(`The auction module needs the map ${HALL}.`);

  // The price guide (content.md, Origin manifests): each origin and size's expected value, computed once at boot.
  const inventory = ctx.use('inventory');
  const guide = new Map<string, number>();
  for (const [originId, origin] of ctx.content('origin'))
    for (const [sizeId, size] of ctx.content('crate_size')) guide.set(`${originId}/${sizeId}`, expectedValue(inventory, origin, size.rolls));

  let match: Match | null = null;
  const lots = lotsPart(ctx, hall);
  const booths = boothsPart(hall);
  const fx = effects(ctx);
  const clock = clockPart(ctx, hall, booths.onPad, fx);
  const payment = paymentPart(ctx, hall, booths.boothOf);
  const sealed = sealedPart(ctx, hall, () => match);
  const reveal = revealPart(ctx, chat, sealed.bids, (m, band) => {
    const crate = clock.stageCrate();
    if (crate !== null) fx.burst(BURSTS[band], crate);
    // The gavel at a knock-down, the crate cracking, and the crowd by band: to the match's seats only.
    const to = m.present();
    if (band !== 'passed') fx.play('crate-night:snd_gavel', null, to);
    fx.play('crate-night:snd_crack', crate, to);
    const crowd = CROWD[band];
    if (crowd !== undefined) fx.play(crowd, null, to);
  });
  // R13: everyone sees the ring of motes over a crate being inspected.
  // Only the inspector hears the muffled rattle when the count comes in.
  const inspect = inspectPart(ctx, hall, () => match, {
    started: (_m, _seat, crate) => fx.burst('crate-night:p_inspect', crate),
    done: (_m, seat) => fx.play('crate-night:snd_inspect', null, [seat.entity]),
  });
  const startMatch = (players: EntityId[]): void => {
    match = new Match(ctx, hall, players, [lots, inspect, booths, clock, sealed, payment, reveal, counters, {
      closed: (m, winners) => {
        const list = names(winners.map((w) => w.name));
        chat.system(`Closing time! ${list} ${winners.length > 1 ? 'share' : 'takes'} the night with ${m.coin(winners[0]!)} coin.`, m.audience());
      },
      ended: (m) => {
        for (const s of m.seats)
          if (hall.entities.exists(s.entity)) hall.requestTransfer(s.entity, { map: HALL, ...GATHERING, floor: 0 });
        match = null;
      },
    }]);
  };
  // Coins on the counter for a sale to the pawnbroker, to the seller.
  ctx.on(ItemSold, (_instance, sale) => {
    if (sale.shop === 'crate-night:pawnbroker') fx.play('crate-night:snd_coin', sale.player as EntityId, [sale.player as EntityId]);
  });
  const counters = countersPart(ctx, hall, chat, (player, cue) => figs.line('crate-night:lines_penhallow', 'fig_penhallow', player, cue), () => match);
  // Penhallow greets during selling phases and says the counter is closed otherwise.
  figs.voice('fig_penhallow', (figure, player) => figs.line('crate-night:lines_penhallow', figure, player, counters.selling() ? 'greeting' : 'closed') ?? { reject: 'nothing_to_say' });
  // Vole gives tips between lots, never while one is called or on the clock.
  figs.voice('fig_vole', (figure, player, set) => {
    if (match !== null && (match.phase === 'call' || match.phase === 'clock')) return { reject: 'vole_is_busy' };
    return figs.nextLine(figure, player, set) ?? { reject: 'nothing_to_say' };
  });
  // Harrow, in the gallery, has only his Last Lot lines to give (his parting line waits for the ending, M5).
  figs.voice('fig_harrow', (figure, player, set) => figs.nextLine(figure, player, set, 'lastlot') ?? { reject: 'nothing_to_say' });
  // R33: the hall channel reaches the players in the sender's hall copy, and only from inside one.
  chat.channel({
    id: 'auction:hall',
    label: 'Hall',
    audience: (instance) => (instance.mapId === HALL ? instance.entities.with(PlayerControlled) : { reject: 'not_in_hall' }),
  });
  const table = signingTable(ctx, hall, { busy: () => match !== null, start: startMatch });

  ctx.system(
    defineSystem({
      id: 'auction:hall',
      run: (instance) => {
        if (instance !== hall) return;
        match?.update();
        counters.update();
        table.update();
      },
    }),
  );
  ctx.onPlayerArrive((instance, entity) => {
    if (instance === hall) table.show(entity);
  });

  return {
    config: ctx.config,
    table: () => {
      const s = table.state();
      return { signed: [...s.onPad.entries()].sort((a, b) => a[0] - b[0]).map(([, id]) => id), startsAt: s.startsAt };
    },
    match: () => match?.view() ?? null,
    result: () => {
      const r = match?.result;
      return r == null ? null : { winner: r.winner?.entity ?? null, price: r.price };
    },
    guide: (origin, size) => guide.get(`${origin}/${size}`),
    lots: () => (match?.lots ?? []).map((l) => ({ ...l, contents: new Map(l.contents) })),
  };
});
