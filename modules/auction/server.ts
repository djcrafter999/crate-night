import type {} from '@flagstone-engine/chat/shared';
import type {} from '@flagstone-engine/inventory/shared';
import type { EntityId, MapId } from '@flagstone-engine/schema';
import { defineServer } from '@flagstone-engine/server';
import { ItemSold } from '@flagstone-engine/shops/shared';
import { defineSystem, type MapInstance, PlayerControlled, Position, reject, Sprite } from '@flagstone-engine/sim';
import { type Booth, boothsPart } from './booths.ts';
import { clockPart } from './clock.ts';
import { doorPart } from './door.ts';
import { collectorPart } from './collector.ts';
import { countersPart } from './counters.ts';
import { figures } from './figures.ts';
import { BURSTS, CROWD, effects } from './fx.ts';
import { inspectPart } from './inspect.ts';
import { expectedValue } from './lots.ts';
import { STRONGBOX, strongboxOf } from './strongbox.ts';
import { lotsPart } from './lots-part.ts';
import { Match, type MatchParts } from './match.ts';
import { paymentPart } from './payment.ts';
import { guideFrom } from './regulars.ts';
import { createPurse, regularsPart } from './regulars-part.ts';
import { names, revealPart } from './reveal.ts';
import { type AuctionApi, auctionModule, BidIntent, InspectIntent, type Regular, RulesEvent, SellSetIntent } from './shared.ts';
import { sealedPart } from './sealed.ts';
import { signingTable } from './table.ts';

const HALL = 'crate-night:hall' as MapId;
const QUAY = 'crate-night:quay' as MapId;
/**
 * Where seats appear in their hall copy (content.md, Hall layout: the gathering spot): the column of their
 * booth, odd booths on the first row and even ones on the second, so seats on one row stand four tiles
 * apart and no two names overlap (#108). Two and three tiles from the plinths, so the crates of the first
 * Preview are in view in a window 768 px high.
 */
const GATHERING_ROWS = [20, 21] as const;
const gatheringSpot = (booth: Booth) => ({ x: booth.pad.x, y: GATHERING_ROWS[booth.n % 2 === 1 ? 0 : 1], floor: booth.pad.floor });
/** The quay's two signing tables (content.md, Quay layout), and where their seats come back to after Closing (R6). */
const TABLES = [
  { name: 'A', tag: 'table_a', back: { x: 11, y: 10, floor: 0 } },
  { name: 'B', tag: 'table_b', back: { x: 27, y: 10, floor: 0 } },
] as const;

/** One running match and the parts the module talks to directly. */
interface Running {
  readonly match: Match;
  readonly inspect: ReturnType<typeof inspectPart>;
  readonly sealed: ReturnType<typeof sealedPart>;
  readonly counters: ReturnType<typeof countersPart>;
  readonly collector: ReturnType<typeof collectorPart>;
  readonly booths: ReturnType<typeof boothsPart>;
  /** Since when no human seat has been connected (R30), or null. */
  aloneSince: number | null;
}

/** The phases in which seats stand in their booths (R14): a seat coming back then goes to its booth (R30). */
const BOOTH_PHASES = new Set(['call', 'clock', 'reveal', 'sealed_bid', 'last_reveal']);

/** The auction module's server part: quay tables, matches in their own hall copies, lots, the clock, selling (README.md). */
export const auction = defineServer(auctionModule, (ctx): AuctionApi => {
  const { world, config } = ctx;
  const chat = ctx.use('chat');
  const figs = figures(ctx, chat);

  const quay = world.instance(QUAY);
  if (quay === undefined) throw new Error(`The auction module needs the map ${QUAY}.`);
  if (world.project.maps.get(HALL) === undefined) throw new Error(`The auction module needs the map ${HALL}.`);

  // The price guide (content.md, Origin manifests): each origin and size's expected value, computed once at boot.
  const inventory = ctx.use('inventory');
  // R36: the locked strongbox is worth nothing to the pawnbroker; the guide counts it at its average payout.
  const strongbox = strongboxOf(ctx.content('strongbox_table'));
  const worth = new Map(strongbox === undefined ? [] : [[STRONGBOX, strongbox.average]]);
  const guide = new Map<string, number>();
  for (const [originId, origin] of ctx.content('origin'))
    for (const [sizeId, size] of ctx.content('crate_size')) guide.set(`${originId}/${sizeId}`, expectedValue(inventory, origin, size.rolls, worth));

  /** Running matches by the key of their hall copy, oldest first. */
  const running = new Map<string, Running>();
  /** Which hall copy each seated character belongs to (the perMatch policy's answer). */
  const seatKeys = new Map<string, string>();
  /** Hall copies whose match ended, released once their players have gone. */
  const releasing = new Set<string>();
  let nextKey = 1;
  const fx = effects(ctx);

  const runningIn = (instance: MapInstance | undefined): Running | undefined =>
    instance !== undefined && instance.mapId === HALL ? running.get(instance.instanceKey) : undefined;
  const latest = (): Running | undefined => [...running.values()].at(-1);
  const pick = (key?: string): Running | undefined => (key === undefined ? latest() : running.get(key));

  // R4: a match's seats go into its own hall copy; anyone else gets no copy (a portal fails, a login goes to the quay).
  ctx.instancePolicy('perMatch', (request) => {
    const key = request.character === null ? undefined : seatKeys.get(request.character);
    return key !== undefined && running.has(key) ? key : null;
  });

  // R32: the regulars read a lot's guide from its public hints; R3: they fill short tables in this order.
  const regularGuide = guideFrom(inventory, ctx.content('origin'), ctx.content('crate_size'), [...ctx.content('quiet_crate').values()][0], config.rounds, worth);
  const regularDefs = [...ctx.content('regular').entries()].sort((a, b) => a[1].order - b[1].order).map(([id, def]) => ({ id, def }));

  /**
   * R37: a crate note a human seat wins becomes its next unlogged note at
   * once (the logbook opens the note reader); every note leaves the bags
   * at Closing.
   */
  const NOTE = 'crate-night:crate_note';
  const notesPart: MatchParts = {
    entered(m, phase) {
      if (phase === 'closing') for (const s of m.seats) if (world.instanceOf(s.entity) !== undefined) inventory.take(s.entity, NOTE, inventory.count(s.entity, NOTE));
      if (phase !== 'reveal' && phase !== 'last_reveal') return;
      const winner = m.result?.winner;
      const found = m.currentLot()?.contents.get(NOTE) ?? 0;
      if (winner == null || winner.character === null || found === 0 || !ctx.has('logbook')) return;
      for (let i = 0; i < found; i++) ctx.use('logbook').foundNote(winner.character);
    },
  };

  /**
   * R41: the ending beat. An Archivist (all 12 notes) who wins the
   * Marigold's ledger for the first time hears Vole read its first page
   * to the whole match, Harrow says his parting line and leaves that hall
   * copy, and the logbook marks the ledger read. Otherwise it is cargo.
   */
  const LEDGER = 'crate-night:marigold_ledger';
  const ledgerPart: MatchParts = {
    entered(m, phase) {
      if (phase !== 'last_reveal') return;
      const winner = m.result?.winner;
      if (winner == null || winner.character === null || (m.currentLot()?.contents.get(LEDGER) ?? 0) === 0 || !ctx.has('logbook')) return;
      if (!ctx.use('logbook').readLedger(winner.character)) return;
      const to = m.present();
      for (const line of ctx.content('banter').get('crate-night:banter_ledger')?.lines ?? []) chat.system(`Vole: ${line}`, to);
      const parting = ctx.content('lines').get('crate-night:lines_harrow')?.lines.find((l) => l.cue === 'parting');
      if (parting !== undefined) chat.system(parting.text, to);
      figs.remove(m.instance, 'fig_harrow');
    },
  };

  const startMatch = (table: (typeof TABLES)[number], players: EntityId[], regularIds: readonly string[] = []): void => {
    const key = `match-${nextKey++}`;
    const hall = world.instances.create(HALL, key);
    // R3: each regular's seat is a purse in the hall copy (its figure is drawn by the regulars part).
    const purses = new Map<EntityId, { id: string; def: Regular }>();
    for (const id of regularIds) {
      const r = regularDefs.find((x) => x.id === id);
      if (r !== undefined) purses.set(createPurse(ctx, hall, r.def), r);
    }
    let match: Match | null = null;
    const current = () => match;
    const lots = lotsPart(ctx, hall);
    const booths = boothsPart(hall);
    const clock = clockPart(ctx, hall, booths.onPad, fx);
    const payment = paymentPart(ctx, hall, booths.boothOf);
    const sealed = sealedPart(ctx);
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
    const inspect = inspectPart(ctx, hall, {
      started: (_m, _seat, crate) => fx.burst('crate-night:p_inspect', crate),
      done: (_m, seat) => fx.play('crate-night:snd_inspect', null, [seat.entity]),
    });
    const counters = countersPart(ctx, hall, chat, (player, cue) => figs.line('crate-night:lines_penhallow', 'fig_penhallow', player, cue), current);
    const collector = collectorPart(ctx, hall, chat, fx, (player, cue) => figs.line('crate-night:lines_oyelaran', 'fig_oyelaran', player, cue), current);
    const regulars = regularsPart(ctx, hall, chat, {
      boothOf: booths.boothOf,
      guide: regularGuide,
      price: () => clock.state()?.price ?? null,
      bid: (m, seat, amount) => void sealed.bid(m, seat, amount),
    });
    match = new Match(
      ctx,
      hall,
      [...players, ...purses.keys()],
      [
        lots,
        inspect,
        booths,
        clock,
        sealed,
        payment,
        notesPart,
        reveal,
        // After the reveal, so Vole reads the ledger once the Quiet Crate is knocked down (R41).
        ledgerPart,
        counters,
        collector,
        doorPart(hall, { map: QUAY, ...table.back }),
        // After the sealed part, so a regular's sealed bid comes after the bids are cleared.
        regulars,
        {
          closed: (m, winners) => {
            // R38: each human seat that did not leave adds the match to its logbook (a match ended early never closes).
            if (ctx.has('logbook'))
              for (const s of m.seats)
                if (s.character !== null && s.left !== true)
                  ctx.use('logbook').addMatch(s.character, { won: winners.includes(s), coin: m.coin(s), bestLot: s.bestLot ?? null, sets: [...s.setsSold] });
            // R40: the human seats that stayed go on the best-nights board (a match with regulars counts too).
            if (ctx.has('logbook')) ctx.use('logbook').closeNight(m.seats.filter((s) => s.character !== null && s.left !== true).map((s) => ({ name: s.name, coin: m.coin(s) })));
            const list = names(winners.map((w) => w.name));
            chat.system(`Closing time! ${list} ${winners.length > 1 ? 'share' : 'takes'} the night with ${m.coin(winners[0]!)} coin.`, m.audience());
          },
          ended: (m) => {
            // R6: every seat goes back to the quay, beside the table it signed at.
            for (const s of m.seats) if (hall.entities.exists(s.entity)) hall.requestTransfer(s.entity, { map: QUAY, ...table.back });
            for (const s of m.seats) if (s.character !== null && seatKeys.get(s.character) === key) seatKeys.delete(s.character);
            running.delete(key);
            releasing.add(key);
          },
        },
      ],
      { key, table: table.name, regulars: purses },
    );
    running.set(key, { match, inspect, sealed, counters, collector, booths, aloneSince: null });
    for (const seat of match.seats) {
      if (seat.regular !== undefined) continue; // a regular's figure is in its booth from the start (regulars-part.ts)
      if (seat.character !== null) seatKeys.set(seat.character, key);
      const booth = booths.boothOf(seat);
      if (booth === undefined) throw new Error(`${HALL} has no booth ${seat.booth}.`);
      world.instanceOf(seat.entity)?.requestTransfer(seat.entity, { map: HALL, ...gatheringSpot(booth) });
    }
  };

  // The Logbook panel names the sets a character has sold (R38).
  if (ctx.has('logbook')) {
    const sets = ctx.content('set');
    ctx.use('logbook').describeSets([...sets.entries()].map(([id, set]) => ({ id, name: set.name })));
  }
  ctx.intent(InspectIntent, (instance, player, { entity }) => {
    const r = runningIn(instance);
    return r === undefined ? reject('not_in_preview') : r.inspect.lean(r.match, player, entity);
  });
  ctx.intent(BidIntent, (instance, player, { amount }) => {
    const r = runningIn(instance);
    return r === undefined ? reject('not_bidding') : r.sealed.bid(r.match, player, amount);
  });
  // R27: nobody drops items, in a hall copy or on the quay.
  ctx.guard((_instance, _entity, intent) => (intent === 'inventory:drop' ? 'no_drops' : undefined));
  ctx.on(ItemSold, (instance, sale) => {
    runningIn(instance)?.counters.sold(sale);
    // Coins on the counter for a sale to the pawnbroker, to the seller.
    if (sale.shop === 'crate-night:pawnbroker') fx.play('crate-night:snd_coin', sale.player as EntityId, [sale.player as EntityId]);
  });

  const matchOf = (player: EntityId): Running | undefined => runningIn(world.instanceOf(player));
  ctx.intent(SellSetIntent, (instance, player, { set }) => {
    const r = runningIn(instance);
    return r === undefined ? reject('not_seated') : r.collector.sell(player, set);
  });
  // R34: Oyelaran names the closest set and what it lacks in the selling phases, and says her table is closed otherwise.
  figs.voice('fig_oyelaran', (figure, player) => {
    const r = matchOf(player);
    if (r?.counters.selling() !== true) return figs.line('crate-night:lines_oyelaran', figure, player, 'closed') ?? { reject: 'nothing_to_say' };
    return r.collector.hintLine(player) ?? { reject: 'nothing_to_say' };
  });
  // Penhallow greets during selling phases and says the counter is closed otherwise.
  figs.voice('fig_penhallow', (figure, player) =>
    figs.line('crate-night:lines_penhallow', figure, player, matchOf(player)?.counters.selling() === true ? 'greeting' : 'closed') ?? { reject: 'nothing_to_say' },
  );
  // Vole gives tips between lots, never while one is called or on the clock.
  figs.voice('fig_vole', (figure, player, set) => {
    const m = matchOf(player)?.match;
    if (m !== undefined && (m.phase === 'call' || m.phase === 'clock')) return { reject: 'vole_is_busy' };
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

  // R1, R2, R4: the quay's two signing tables; a table waits while every hall copy is in use.
  const tables = TABLES.map((t) =>
    signingTable(ctx, quay, {
      name: t.name,
      tag: t.tag,
      full: () => running.size >= config.maxHalls,
      regulars: regularDefs.map((r) => ({ id: r.id, name: r.def.name })),
      start: (players, regs) => startMatch(t, players, regs),
    }),
  );

  ctx.system(
    defineSystem({
      id: 'auction:tables',
      run: (instance) => {
        if (instance === quay) {
          for (const t of tables) t.update();
          for (const key of [...releasing]) {
            const copy = world.instance(HALL, key);
            if (copy === undefined) releasing.delete(key);
            else if (!world.instances.hasPlayers(copy)) world.instances.release(HALL, key);
          }
          return;
        }
        const r = runningIn(instance);
        if (r === undefined) return;
        // The Gathering begins on the copy's first tick, when its seats have arrived.
        r.match.begin();
        r.match.update();
        r.counters.update();
        r.collector.update();
        // R30: with no human seat connected for abandonMs, the match ends at once, without records.
        const online = new Set(ctx.players().filter((p) => p.online).map((p) => p.entity));
        const anyone = r.match.seats.some((s) => s.character !== null && online.has(s.entity) && instance.entities.exists(s.entity));
        if (anyone) r.aloneSince = null;
        else {
          r.aloneSince ??= world.tick;
          if (world.tick - r.aloneSince >= world.ticksFor(config.abandonMs)) {
            ctx.log(`${r.match.key}: no player connected for ${config.abandonMs / 1000} s; the match ends without records.`);
            r.match.abort();
          }
        }
      },
    }),
  );
  /**
   * A seat's player wears its booth's colour in its hall copy, and everyone wears the plain sprite anywhere else.
   * Set on every way into a map, because the engine saves a character's sprite: a login after a crash or a match
   * that ended without the player may bring back a booth's.
   */
  const dress = (instance: MapInstance, entity: EntityId): void => {
    const sprite = instance.entities.get(entity, Sprite);
    const character = instance.entities.get(entity, PlayerControlled)?.characterId;
    if (sprite === undefined || character === undefined) return;
    const booth = runningIn(instance)?.match.seats.find((s) => s.character === character)?.booth;
    const spriteId = booth === undefined ? world.project.config.player.sprite : `crate-night:character_booth_${booth}`;
    if (sprite.spriteId !== spriteId) instance.entities.set(entity, Sprite, { ...sprite, spriteId });
  };
  ctx.onPlayerEnter(dress);
  ctx.onPlayerArrive((instance, entity) => {
    dress(instance, entity);
    if (instance === quay) for (const t of tables) t.show(entity);
    const r = runningIn(instance);
    if (r === undefined || r.match.moving.delete(entity)) return; // a move into or out of a booth is no return
    returned(r, instance, entity);
    r.match.welcome(entity);
  });
  // R31: leaving a match for the quay. The seat stays in the standings with its coin, out of every lot left, with no record.
  ctx.command({
    name: 'auction-leave',
    aliases: ['leave'],
    role: 'player',
    usage: '',
    description: 'Leave your match for the quay; your seat stays in the standings, out of every lot left (R31).',
    run: (_args, actor) => {
      const player = ctx.players().find((p) => p.online && p.account === actor.name);
      const r = player === undefined ? undefined : runningIn(world.instanceOf(player.entity));
      const seat = player === undefined ? undefined : r?.match.seatOf(player.entity);
      if (player === undefined || r === undefined || seat === undefined) return { ok: false, output: 'You are not in a match.' };
      seat.awayCoin = r.match.coin(seat);
      seat.left = true;
      if (seat.character !== null) seatKeys.delete(seat.character);
      const table = TABLES.find((t) => t.name === r.match.table) ?? TABLES[0];
      r.match.instance.requestTransfer(player.entity, { map: QUAY, ...table.back });
      chat.system(`${seat.name} has left the hall. Their seat stays at ${seat.awayCoin} coin.`, r.match.present().filter((e) => e !== player.entity));
      return { ok: true, output: 'You leave the hall for the quay. Your seat stays in the standings, out of every lot left.' };
    },
  });

  // The rules card is a window of the browser client: this asks the player's own browser to open it (#98).
  ctx.command({
    name: 'auction-rules',
    aliases: ['rules'],
    role: 'player',
    usage: '',
    description: 'Open the rules card: the rules in five short lines.',
    run: (_args, actor) => {
      const player = ctx.players().find((p) => p.online && p.account === actor.name);
      if (player === undefined) return { ok: false, output: 'You are not in the world.' };
      ctx.notify(RulesEvent, {}, [player.entity]);
      return { ok: true, output: 'You read the rules card.' };
    },
  });

  // Operations (docs/operations.md): the running matches, and ending a stuck one.
  ctx.command({
    name: 'auction-matches',
    role: 'moderator',
    usage: '',
    description: 'List the running matches: key, table, phase, round and lot, seats and coin.',
    run: () => {
      if (running.size === 0) return { ok: true, output: 'No matches running.' };
      const lines = [...running.values()].map(({ match: m }) => {
        const seats = m.seats.map((s) => `${s.name} ${m.coin(s)}`).join(', ');
        return `${m.key} (table ${m.table}): ${m.phase}, round ${m.round} lot ${m.lot}, since tick ${m.startedAt}; ${seats}`;
      });
      return { ok: true, output: [`${running.size} of ${config.maxHalls} hall copies in use.`, ...lines].join('\n') };
    },
  });
  ctx.command({
    name: 'auction-end',
    role: 'moderator',
    usage: '<match key>',
    description: 'End a stuck match at once, without Closing or records; its seats go back to the quay (as R30 does).',
    run: (args, actor) => {
      const r = running.get(args[0] ?? '');
      if (r === undefined) return { ok: false, output: `No running match ${args[0] ?? ''}. /auction-matches lists them.` };
      chat.system('The house has closed this hall for the night. Back to the quay, everyone.', r.match.present());
      ctx.log(`${r.match.key}: ended by ${actor.name}; no records.`);
      r.match.abort();
      return { ok: true, output: `${args[0]} ended; its seats are going back to the quay.` };
    },
  });

  // R30: a seat whose player leaves the world keeps its coin in the standings until they are back.
  ctx.onPlayerLeave((instance, entity) => {
    const r = runningIn(instance);
    const seat = r?.match.seatOf(entity);
    if (r !== undefined && seat !== undefined) seat.awayCoin = inventory.currency(entity);
  });

  /** R30: a seat's player is back in its hall copy (logged in again): the seat follows its new entity, to its booth or the floor as the phase needs. */
  const returned = (r: Running, hall: MapInstance, entity: EntityId): void => {
    const m = r.match;
    const character = hall.entities.get(entity, PlayerControlled)?.characterId;
    const seat = m.seats.find((s) => s.character !== null && s.character === character);
    // Back within the linger time the character keeps its entity, moved with the booths while away: nothing to do.
    if (seat === undefined || !m.started || seat.entity === entity) return;
    seat.entity = entity;
    delete seat.awayCoin;
    const booth = r.booths.boothOf(seat);
    const at = hall.entities.get(entity, Position);
    if (booth === undefined || at === undefined) return;
    const inBooth = (at.x === booth.pad.x && at.y === booth.pad.y) || (at.x === booth.back.x && at.y === booth.back.y);
    const want = BOOTH_PHASES.has(m.phase) ? booth.back : inBooth || r.booths.booths.some((b) => b.back.x === at.x && b.back.y === at.y) ? booth.exit : null;
    if (want !== null && (want.x !== at.x || want.y !== at.y)) {
      m.moving.add(entity);
      hall.requestTransfer(entity, { map: HALL, ...want });
    }
  };

  return {
    config: ctx.config,
    table: (name = 'A') => {
      const t = tables.find((x) => x.name === name);
      if (t === undefined) throw new Error(`No signing table ${name}.`);
      const s = t.state();
      return { signed: [...s.onPad.entries()].sort((a, b) => a[0] - b[0]).map(([, id]) => id), startsAt: s.startsAt, full: s.full, regulars: s.regulars };
    },
    match: (key) => pick(key)?.match.view() ?? null,
    matches: () => [...running.values()].map((r) => r.match.view()),
    result: (key) => {
      const r = pick(key)?.match.result;
      return r == null ? null : { winner: r.winner?.entity ?? null, price: r.price };
    },
    guide: (origin, size) => guide.get(`${origin}/${size}`),
    openStrongbox: (player) => {
      const r = matchOf(player);
      const seat = r?.match.seatOf(player);
      if (r === undefined || seat === undefined || strongbox === undefined || !r.counters.selling()) {
        chat.system('The strongbox will not open here. Try it at a Sell break or at Last Call.', [player]);
        return { ok: false, code: 'not_selling' };
      }
      if (!inventory.take(player, STRONGBOX, 1)) return { ok: false, code: 'no_strongbox' };
      const coin = strongbox.roll(world.rng);
      if (coin > 0) inventory.addCurrency(player, coin);
      // The lock and the spring, to the opener only (content.md, Sounds).
      fx.play('crate-night:snd_strongbox', null, [player]);
      chat.system(coin === 0 ? 'The lock springs open on an empty box.' : `The lock springs open: ${coin} coin inside!`, [player]);
      return { ok: true, coin };
    },
    lots: (key) => (pick(key)?.match.lots ?? []).map((l) => ({ ...l, contents: new Map(l.contents) })),
  };
});
