import { type EntityId, ref, z } from '@flagstone-engine/schema';
import { defineComponent, defineEvent, defineIntent, defineModule } from '@flagstone-engine/sim';
import type { Lot } from './lots.ts';

const ms = (fallback: number, what: string) => z.number().int().min(50).default(fallback).describe(what);

/** The module's config, given next to it in flagstone.config.ts: [auction, { ... }]. Times are in ms (R6). */
export const AuctionConfigSchema = z.strictObject({
  minSeats: z.number().int().min(1).max(8).default(4).describe('Signed players that start the countdown (R2).'),
  maxSeats: z.number().int().min(1).max(8).default(8).describe('Signing pads and booths per table (R1).'),
  stake: z.number().int().min(0).default(300).describe('Coin every seat has when a match starts (R5).'),
  maxHalls: z.number().int().min(1).default(12).describe('Hall copies (matches) that may run at once (R4).'),
  abandonMs: ms(60_000, 'A match with no human seat connected this long ends at once, without records (R30).'),
  regularsAfterMs: ms(60_000, 'How long 2 or 3 players stay signed without a countdown before regulars fill the table (R3).'),
  countdownMs: ms(20_000, 'Starting countdown once minSeats are signed (R2).'),
  fullCountdownMs: ms(5_000, 'Countdown once every pad is taken, if sooner (R2).'),
  gatheringMs: ms(20_000, 'Gathering before round 1 (R6).'),
  rounds: z.number().int().min(1).default(5).describe('Rounds of clock auctions (R6).'),
  lotsPerRound: z.number().int().min(1).max(4).default(4).describe('Lots in each round (R8).'),
  previewMs: ms(25_000, 'Preview at the start of each round (R6).'),
  callMs: ms(3_000, 'Call before each clock (R15).'),
  stepMs: ms(500, 'Time between clock steps (R16).'),
  revealMs: ms(5_000, 'Reveal after each knock-down or pass-in (R22).'),
  sellBreakMs: ms(40_000, 'Sell break after each round but the last (R6).'),
  lastCallMs: ms(40_000, 'Last Call after the last round (R6).'),
  closingMs: ms(15_000, 'Closing, before seats go back to the floor (R6).'),
  lastPreviewMs: ms(20_000, 'Preview of the Last Lot, after the last round (R6, R28).'),
  sealedBidMs: ms(15_000, 'Sealed bidding of the Last Lot (R6, R29).'),
  lastRevealMs: ms(8_000, 'Reveal of the Last Lot, with every bid (R6, R29).'),
  inspectMs: ms(2_000, 'Standing still next to a crate before the inspect tells its item count (R13).'),
  clockSteps: z
    .array(z.strictObject({ below: z.number().int().min(1).optional(), step: z.number().int().min(1) }))
    .default([
      { below: 60, step: 2 },
      { below: 150, step: 5 },
      { step: 10 },
    ])
    .describe('Clock steps: the first entry whose `below` is above the price gives the step (R16).'),
});
export type AuctionConfig = z.output<typeof AuctionConfigSchema>;

/** `content/crate_size/<name>.json`: a crate size (content.md, Crate sizes). */
export const CrateSizeSchema = z.strictObject({
  name: z.string().min(1).describe('Shown on hints: small or large.'),
  rolls: z.number().int().min(1).describe('Rolls of the origin manifest (R9).'),
  tare: z.number().int().min(0).describe('Weight of the empty crate in kg (R10).'),
  opening: z.number().int().min(1).describe('Opening price of the clock (R16).'),
  sprite: ref('sprites', 'Sprite of the crate on plinths and the stage.'),
});
export type CrateSize = z.output<typeof CrateSizeSchema>;

/** `content/origin/<name>.json` (hidden): a port and its manifest (content.md, Origin manifests). */
export const OriginSchema = z.strictObject({
  name: z.string().min(1).describe('Name of the port.'),
  stencil: z.string().nullable().describe('Stencil painted on its crates; null reads "no stencil" (R12).'),
  manifest: z
    .array(
      z.strictObject({
        item: ref('items'),
        weight: z.number().positive(),
        min: z.number().int().min(1).default(1),
        max: z.number().int().min(1).default(1),
      }),
    )
    .min(1)
    .describe('Rows picked by weight, with a count from min to max (R9).'),
});
export type Origin = z.output<typeof OriginSchema>;

/** `content/quiet_crate/<name>.json` (hidden): the Last Lot's crate (content.md, The Quiet Crate; R28). */
export const QuietCrateSchema = z.strictObject({
  name: z.string().min(1).describe('Its name in the hall.'),
  size: ref('crate_size', 'The crate size it is shown as (and its opening bid).'),
  weightHint: z.number().int().min(1).describe('The weight hint, whatever is inside: "packed to weight with straw" (R28).'),
  rolls: z.number().int().min(1).default(1).describe('Rolls of its manifest.'),
  /** Items it always holds besides its rolls (from M4, one crate note: R37). */
  always: z.array(z.strictObject({ item: ref('items'), count: z.number().int().min(1) })).default([]).describe('Items it always holds besides its rolls.'),
  manifest: OriginSchema.shape.manifest,
});
export type QuietCrate = z.output<typeof QuietCrateSchema>;

/** `content/lot_draw/<name>.json` (hidden): how lots draw an origin and a size (R8). */
export const LotDrawSchema = z.strictObject({
  origins: z
    .array(
      z.strictObject({
        origin: ref('origin'),
        weight: z.number().positive(),
        maxPerRound: z.number().int().min(1).optional().describe('At most this many a round; more are redrawn (R8).'),
      }),
    )
    .min(1),
  sizes: z.array(z.strictObject({ size: ref('crate_size'), weight: z.number().positive() })).min(1),
});
export type LotDraw = z.output<typeof LotDrawSchema>;

/** `content/lines/<name>.json`: what a figure says (content.md, Dialogues). */
export const LinesSchema = z.strictObject({
  lines: z
    .array(z.strictObject({ text: z.string().min(1), cue: z.string().optional() }))
    .min(1)
    .describe('Lines, each with an optional cue (greeting, closed, ...).'),
  inOrder: z.boolean().default(false).describe('Said in order from the first line, cycling (Minnow); otherwise from a seeded place.'),
});
export type Lines = z.output<typeof LinesSchema>;

/** `content/banter/<name>.json`: the auctioneer's lines for one cue (R23). */
export const BanterSchema = z.strictObject({
  cue: z.string().min(1).describe('When Vole says it: open, preview, call, jackpot, good, wash, loss, ...'),
  lines: z.array(z.string().min(1)).min(1).describe('One is drawn with the seeded RNG; {placeholders} are filled in.'),
});
export type Banter = z.output<typeof BanterSchema>;

/** `content/set/<name>.json`: a collector's set (R34): one of each item sells for their values plus the bonus. */
export const SetSchema = z.strictObject({
  name: z.string().min(1).describe('Shown on the collector\'s panel.'),
  items: z.array(z.string().min(1)).min(2).describe('Item IDs, one of each needed.'),
  bonus: z.number().int().positive().describe('Paid on top of the items\' values.'),
});
export type GameSet = z.output<typeof SetSchema>;

/** `content/strongbox_table/<name>.json`: the locked strongbox's hidden payouts (R36), server side only. */
export const StrongboxTableSchema = z.strictObject({
  entries: z
    .array(z.strictObject({ coin: z.number().int().min(0), weight: z.number().int().positive() }))
    .min(1)
    .describe('Coin paid, by weight.'),
});
export type StrongboxTable = z.output<typeof StrongboxTableSchema>;

/** What a round twist does (R35). */
export const TWIST_EFFECTS = ['fast_clock', 'open_lid', 'damp_hold', 'customs_duty'] as const;
export type TwistEffect = (typeof TWIST_EFFECTS)[number];

/** `content/twist/<name>.json`: a round twist (R35), drawn for rounds 3 to 5. */
export const TwistSchema = z.strictObject({
  name: z.string().min(1).describe('Shown on the clock board and named by Vole.'),
  effect: z.enum(TWIST_EFFECTS).describe('What it does to the round (R35).'),
  line: z.string().min(1).describe("Vole's line when he announces it."),
});
export type Twist = z.output<typeof TwistSchema>;

/** The house regulars' strategies (content.md, Regulars; R32). */
export const STRATEGIES = ['steady', 'nose', 'gambler', 'miser'] as const;
export type StrategyId = (typeof STRATEGIES)[number];

/** `content/regular/<name>.json`: a house regular who fills short tables (R3, R32). */
export const RegularSchema = z.strictObject({
  name: z.string().min(1),
  sprite: ref('sprites'),
  animation: z.string().default('idle'),
  strategy: z.enum(STRATEGIES).describe('How its ceiling comes from the guide (content.md, Regulars).'),
  lines: ref('lines', 'Seated, won and stepped_back lines.'),
  order: z.number().int().min(1).describe('Seating order when regulars fill a table (1 first).'),
});
export type Regular = z.output<typeof RegularSchema>;

/** Placed `figure`: a standing person with a name and a line set. */
export const FigureProps = z.strictObject({
  name: z.string().min(1),
  sprite: ref('sprites'),
  animation: z.string().default('idle'),
  lines: ref('lines').optional(),
});
/** Placed `plinth_crate`: where lot n's crate stands during a Preview. */
export const PlinthCrateProps = z.strictObject({ lot: z.number().int().min(1).max(4) });
/** Placed `last_lot_stand`: where the Quiet Crate stands during the Last Lot's Preview. */
export const LastLotStandProps = z.strictObject({});
/** Placed `stage_crate`: the lot stand, where the current lot's crate sits. */
export const StageCrateProps = z.strictObject({});

/** A figure standing in the hall: which line set clicking it draws from (null: none). */
export const FigureTag = defineComponent({
  id: 'auction:figure',
  schema: z.strictObject({ figure: z.string(), lines: z.string().nullable() }),
  version: 1,
  persist: false,
  sync: 'observers',
});

/** Click a figure: it answers with one line, as a system line to the clicker only. */
export const TalkIntent = defineIntent({
  name: 'auction:talk',
  schema: z.strictObject({ entity: z.number().int().positive() }),
});

/** Lean in to a crate on the dock during a Preview (R13): the seat must stand on one of the 8 tiles around it. */
export const InspectIntent = defineIntent({
  name: 'auction:inspect',
  schema: z.strictObject({ entity: z.number().int().positive() }),
});

/** Somebody is leaning in to a crate (R13): sent to everyone in the hall, never with what they learn. */
export const InspectingEvent = defineEvent({
  name: 'auction:inspecting',
  schema: z.strictObject({ name: z.string(), crate: z.number().int(), round: z.number().int(), lot: z.number().int() }),
  broadcast: false,
});

/** An inspect's answer (R13): the crate's total item count, sent to the inspecting player only. */
export const InspectEvent = defineEvent({
  name: 'auction:inspect',
  schema: z.strictObject({ round: z.number().int(), lot: z.number().int(), items: z.number().int() }),
  broadcast: false,
});

/** Set or change this seat's sealed bid for the Last Lot (R29): a whole number from the opening bid to its coin. */
export const BidIntent = defineIntent({
  name: 'auction:bid',
  schema: z.strictObject({ amount: z.number().int() }),
});

/** The seat's own sealed bid as the server holds it (R29): sent to that seat only. */
export const YourBidEvent = defineEvent({
  name: 'auction:your_bid',
  schema: z.strictObject({ amount: z.number().int() }),
  broadcast: false,
});

/** The signing table as everyone in the hall sees it (R1, R2): sent on every change. */
export const TableEvent = defineEvent({
  name: 'auction:table',
  schema: z.strictObject({
    /** Which signing table on the quay: A or B. */
    table: z.string(),
    /** Names of the signed players, in pad order (pad 1 first; empty pads left out). */
    signed: z.array(z.string()),
    pads: z.number().int(),
    /** Server tick the countdown ends at, or null when there is none. */
    startsAt: z.number().int().nullable(),
    /** Server tick house regulars fill the empty seats at if nobody else signs (R3), or null when they are not on their way. */
    fillsAt: z.number().int().nullable(),
    /** Every hall copy is in use: the table waits for one to end (R4). */
    full: z.boolean(),
    /** House regulars taking the empty seats (R3), in seating order. */
    regulars: z.array(z.string()),
  }),
  broadcast: false,
});

export const PHASES = [
  'gathering',
  'preview',
  'call',
  'clock',
  'reveal',
  'sell_break',
  'last_preview',
  'sealed_bid',
  'last_reveal',
  'last_call',
  'closing',
] as const;
export type Phase = (typeof PHASES)[number];

/** The match's phase changed (R6): sent to everyone in the hall. */
export const PhaseEvent = defineEvent({
  name: 'auction:phase',
  schema: z.strictObject({
    phase: z.enum(PHASES),
    /** Round 1 to 5 (0 in Gathering). */
    round: z.number().int(),
    /** Lot 1 to 4 within the round (0 outside lots). */
    lot: z.number().int(),
    /** Server tick the phase started at. */
    at: z.number().int(),
    /** Server tick it ends at, or null when it ends by bidding (the Clock). */
    endsAt: z.number().int().nullable(),
    /** The round's twist (R35), by name, or null. */
    twist: z.string().nullable(),
  }),
  broadcast: false,
});

/** A match ended: the winners (R7). */
export const ClosingEvent = defineEvent({
  name: 'auction:closing',
  schema: z.strictObject({
    winners: z.array(z.string()),
    standings: z.array(z.strictObject({ name: z.string(), coin: z.number().int(), lots: z.number().int() })),
  }),
  broadcast: false,
});

const HintsSchema = z.strictObject({
  lot: z.number().int(),
  round: z.number().int(),
  size: z.string(),
  sizeId: z.string(),
  stencil: z.string(),
  weight: z.number().int(),
  smell: z.string(),
  opening: z.number().int(),
  /** R35, Open Lid: one item drawn from the lot's contents, by name. */
  peek: z.string().optional(),
});

/** A crate standing in the hall (on a plinth in the Preview, on the lot stand from its Call): its public hints. */
export const CrateTag = defineComponent({
  id: 'auction:crate',
  schema: HintsSchema.extend({ where: z.enum(['plinth', 'stage']) }),
  version: 1,
  persist: false,
  sync: 'observers',
});

/** A round's lots and their hints, at its Preview (R8, R10 to R12). Never their contents. */
export const LotsEvent = defineEvent({
  name: 'auction:lots',
  schema: z.strictObject({ round: z.number().int(), lots: z.array(HintsSchema) }),
  broadcast: false,
});

/** The clock board (R15 to R19): the lot's price and who is still in. Sent on every change. */
export const ClockEvent = defineEvent({
  name: 'auction:clock',
  schema: z.strictObject({
    round: z.number().int(),
    lot: z.number().int(),
    price: z.number().int(),
    /** Names of the seats still in, and of those out of this lot. */
    in: z.array(z.string()),
    out: z.array(z.string()),
    /** Tick the next step comes at (null once the lot is decided). */
    nextAt: z.number().int().nullable(),
    /** Set once the lot is knocked down or passed in. */
    result: z.enum(['sold', 'passed']).nullable(),
    winner: z.string().nullable(),
  }),
  broadcast: false,
});

export const BANDS = ['jackpot', 'good', 'wash', 'loss', 'disaster', 'passed'] as const;
export type Band = (typeof BANDS)[number];

/** A lot cracked open on the stage (R22, R23): its contents, value, price and profit, for every seat. */
export const RevealEvent = defineEvent({
  name: 'auction:reveal',
  schema: z.strictObject({
    round: z.number().int(),
    lot: z.number().int(),
    stencil: z.string(),
    size: z.string(),
    contents: z.array(z.strictObject({ item: z.string(), name: z.string(), count: z.number().int(), value: z.number().int() })),
    value: z.number().int(),
    /** The price paid (the opening price when passed in). */
    price: z.number().int(),
    /** Value minus price (0 when passed in). */
    profit: z.number().int(),
    winner: z.string().nullable(),
    band: z.enum(BANDS),
    /** R35, Customs Duty: the duty the winner paid on top of the price (profit counts it). */
    duty: z.number().int().optional(),
    /** The Last Lot only (R29): every seat's sealed bid, highest first (seats that did not bid are left out). */
    bids: z.array(z.strictObject({ name: z.string(), amount: z.number().int() })).optional(),
  }),
  broadcast: false,
});

/** Opens the rules card, for the player who typed /rules. */
export const RulesEvent = defineEvent({ name: 'auction:rules', schema: z.strictObject({}), broadcast: false });

/** Every seat's coin and lots won (R24), sent whenever they change. */
export const StandingsEvent = defineEvent({
  name: 'auction:standings',
  schema: z.strictObject({
    seats: z.array(
      z.strictObject({
        name: z.string(),
        booth: z.number().int(),
        coin: z.number().int(),
        lots: z.number().int(),
        /** In the current lot (null outside Clock). */
        inLot: z.boolean().nullable(),
        /** The seat's player left with /leave (R31) or is disconnected (R30). */
        away: z.enum(['left', 'away']).optional(),
        /** The title the seat's player chose to show (R39). */
        title: z.string().optional(),
      }),
    ),
  }),
  broadcast: false,
});

/** Sell a whole set to the collector (R34): one of each of its items, for their values plus the bonus. */
export const SellSetIntent = defineIntent({
  name: 'auction:sell_set',
  schema: z.strictObject({ set: z.string().min(1) }),
});

/** The collector's panel (R34): opens on a collector tile in a selling phase, with every set and the items held; closes otherwise. */
export const CollectorEvent = defineEvent({
  name: 'auction:collector',
  schema: z.strictObject({
    open: z.boolean(),
    sets: z.array(
      z.strictObject({
        id: z.string(),
        name: z.string(),
        bonus: z.number().int(),
        pays: z.number().int(),
        items: z.array(z.strictObject({ id: z.string(), name: z.string(), value: z.number().int(), held: z.boolean() })),
      }),
    ),
  }),
  broadcast: false,
});

export const auctionModule = defineModule({
  id: 'auction',
  version: '0.1.0',
  dependsOn: ['inventory', 'shops', 'chat'],
  optionalDependsOn: ['particles', 'audio', 'logbook'],
  instancePolicies: { perMatch: "One copy of the map per match (R4): a match's seats go to its copy; nobody else gets in." },
  configSchema: AuctionConfigSchema,
  contentTypes: {
    crate_size: CrateSizeSchema,
    origin: OriginSchema,
    lot_draw: LotDrawSchema,
    quiet_crate: QuietCrateSchema,
    lines: LinesSchema,
    banter: BanterSchema,
    regular: RegularSchema,
    set: SetSchema,
    twist: TwistSchema,
    strongbox_table: StrongboxTableSchema,
  },
  serverOnlyContent: ['origin', 'lot_draw', 'quiet_crate', 'strongbox_table'],
  entityTypes: { figure: FigureProps, plinth_crate: PlinthCrateProps, last_lot_stand: LastLotStandProps, stage_crate: StageCrateProps },
  components: { FigureTag, CrateTag },
  intents: { TalkIntent, InspectIntent, BidIntent, SellSetIntent },
  events: { InspectingEvent, InspectEvent, YourBidEvent, CollectorEvent, TableEvent, PhaseEvent, ClosingEvent, LotsEvent, ClockEvent, RevealEvent, RulesEvent, StandingsEvent },
});

/** What other modules and scripts get from ctx.use('auction'). */
export interface AuctionApi {
  readonly config: AuctionConfig;
  /** Who is signed at a quay table (A, the default, or B), in pad order, and when the countdown ends (tick, or null). */
  table(name?: string): { signed: EntityId[]; startsAt: number | null; full: boolean; regulars: readonly string[] };
  /** A running match by its hall copy's key; without one, the match started last that still runs. Null if none. */
  match(key?: string): MatchView | null;
  /** Every running match, oldest first. */
  matches(): MatchView[];
  /** How a match's current lot ended (winner null: passed in), once it is decided (default: the match started last). */
  result(key?: string): { winner: EntityId | null; price: number } | null;
  /** The price guide: the expected value of a crate of this origin and size (content IDs), server side only. */
  guide(origin: string, size: string): number | undefined;
  /**
   * R36: opens a locked strongbox from the player's bag (the item's use
   * script calls this). Only in a Sell break or Last Call of the player's
   * match: then the box is taken and pays a hidden roll; otherwise it is
   * refused and the box stays.
   */
  openStrongbox(player: EntityId): { ok: true; coin: number } | { ok: false; code: string };
  /** A match's lots this round with their contents (default: the match started last): server side only, for tests. */
  lots(key?: string): Lot[];
}

/** One seat of a match as the API shows it. */
export interface SeatView {
  readonly entity: EntityId;
  readonly name: string;
  /** Booth 1 to 8. */
  readonly booth: number;
  readonly coin: number;
  readonly lotsWon: number;
}

/** A running match as the API shows it. */
export interface MatchView {
  /** The key of the match's hall copy (`match-<n>`). */
  readonly key: string;
  /** The quay table it was signed at (A or B). */
  readonly table: string;
  /** Seats' entities, in booth order (booth 1 first). */
  readonly seats: readonly EntityId[];
  readonly seatViews: readonly SeatView[];
  readonly startedAt: number;
  readonly phase: Phase;
  readonly round: number;
  readonly lot: number;
  /** Tick the phase ends at (null while the clock runs). */
  readonly endsAt: number | null;
  /** The round's twist (R35), by content ID, or null. */
  readonly twist: string | null;
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    auction: AuctionApi;
  }
}
