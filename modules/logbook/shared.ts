import { type EntityId, z } from '@flagstone-engine/schema';
import { defineComponent, defineEvent, defineIntent, defineModule } from '@flagstone-engine/sim';

/** The module's config, given next to it in flagstone.config.ts: [logbook, { ... }]. */
export const LogbookConfigSchema = z.strictObject({});
export type LogbookConfig = z.output<typeof LogbookConfigSchema>;

/** What one character has done across matches (design.md, R37 to R39, R41). Saved with the character. */
export const RecordSchema = z.strictObject({
  matches: z.number().int().min(0),
  wins: z.number().int().min(0),
  /** The highest final coin of any match (R38), 0 before the first. */
  bestNight: z.number().int().min(0),
  /** The best profit on a single lot won (R38), or null before the first lot won. */
  bestLot: z.number().int().nullable(),
  /** Times each set was sold to the collector, by set content ID (R34, R38). */
  sets: z.record(z.string(), z.number().int().min(1)),
  /** Crate notes logged, by number 1 to 12 (R37), in order found. */
  notes: z.array(z.number().int().min(1)),
  /** Whether the character has read the Marigold's ledger (R41). */
  ledgerRead: z.boolean(),
  /** The title the player shows in standings (R39), or null. */
  title: z.string().nullable(),
});
export type LogbookRecord = z.output<typeof RecordSchema>;

export const EMPTY_RECORD: LogbookRecord = { matches: 0, wins: 0, bestNight: 0, bestLot: null, sets: {}, notes: [], ledgerRead: false, title: null };

/** The character's logbook record: saved, and sent to its owner only. */
export const Record = defineComponent({
  id: 'logbook:record',
  schema: RecordSchema,
  version: 1,
  persist: true,
  sync: 'owner',
});

/** R39: the five titles, in the order the Logbook lists them. */
export const TITLES = ['Regular', 'Sharp Eye', 'Collector', 'Archivist', "Auctioneer's Favourite"] as const;
export type Title = (typeof TITLES)[number];

/**
 * R39: the titles a record has earned. Collector needs every set in the
 * game (`allSets`, content IDs) sold at least once.
 */
export function earnedTitles(r: LogbookRecord, allSets: readonly string[]): Title[] {
  const has: Record<Title, boolean> = {
    Regular: r.matches >= 5,
    'Sharp Eye': r.bestLot !== null && r.bestLot >= 200,
    Collector: allSets.length > 0 && allSets.every((s) => (r.sets[s] ?? 0) > 0),
    Archivist: new Set(r.notes).size >= 12,
    "Auctioneer's Favourite": r.wins >= 10,
  };
  return TITLES.filter((t) => has[t]);
}

/** One match's result for one seat, as the auction module hands it over at Closing (R38). */
export const MatchResultSchema = z.strictObject({
  won: z.boolean(),
  coin: z.number().int(),
  /** The seat's best profit on a lot it won this match, or null if it won none. */
  bestLot: z.number().int().nullable(),
  /** Sets sold this match, by content ID. */
  sets: z.array(z.string()),
});
export type MatchResult = z.output<typeof MatchResultSchema>;

/** `content/note/<name>.json` (hidden): one of Ada Quill's twelve crate notes (R37; docs/story.md). */
export const NoteSchema = z.strictObject({
  number: z.number().int().min(1).max(12).describe('1 to 12: the order a character finds them in.'),
  act: z.number().int().min(1).max(3).describe('The act of the story (docs/story.md).'),
  text: z.string().min(1).describe('The letter, as the note reader shows it.'),
});
export type Note = z.output<typeof NoteSchema>;

/** The note reader (R37): a crate note just found, to its finder only. A null number is the blank page of a character who has all 12. */
export const NoteFound = defineEvent({
  name: 'logbook:note',
  schema: z.strictObject({ number: z.number().int().nullable(), act: z.number().int().nullable(), text: z.string() }),
  broadcast: false,
});

/** Asks for the Logbook panel: the notice board on the quay sends it (the `/logbook-open` command does the same). */
export const OpenIntent = defineIntent({
  name: 'logbook:open',
  schema: z.strictObject({}),
});

const NoteTextSchema = z.strictObject({ number: z.number().int(), act: z.number().int(), text: z.string() });

/** The Logbook panel's contents, to its owner only: the record (R38), the notes found to re-read (R37) and the sets sold by name. */
/** R40: one line of the best-nights board. */
export const BestNightSchema = z.strictObject({ name: z.string(), coin: z.number().int(), match: z.number().int().min(1) });
export type BestNight = z.output<typeof BestNightSchema>;
/** R40: the board keeps this many nights. */
export const BEST_NIGHTS = 10;

/** R40: the board with one match's nights added: highest coin first, an earlier night first on a tie, the top 10 kept. */
export function withNights(board: readonly BestNight[], nights: readonly BestNight[]): BestNight[] {
  return [...board, ...nights].sort((a, b) => b.coin - a.coin || a.match - b.match).slice(0, BEST_NIGHTS);
}

const LogbookViewSchema = z.strictObject({
  name: z.string(),
  record: RecordSchema,
  /** R39: the titles earned, in TITLES order. */
  titles: z.array(z.string()),
  notes: z.array(NoteTextSchema),
  /** R40: the best-nights board. */
  best: z.array(BestNightSchema),
  sets: z.array(z.strictObject({ name: z.string(), times: z.number().int() })),
});
export type LogbookView = z.output<typeof LogbookViewSchema>;
export const LogbookEvent = defineEvent({ name: 'logbook:show', schema: LogbookViewSchema, broadcast: false });

export const logbookModule = defineModule({
  id: 'logbook',
  version: '0.1.0',
  configSchema: LogbookConfigSchema,
  optionalDependsOn: ['audio', 'chat'],
  contentTypes: { note: NoteSchema },
  serverOnlyContent: ['note'],
  components: { Record },
  intents: { OpenIntent },
  events: { NoteFound, LogbookEvent },
});

/** What other modules and scripts get from ctx.use('logbook'). */
export interface LogbookApi {
  readonly config: LogbookConfig;
  /** A character's record (`char:<id>`, as PlayerControlled has it): the saved one if they are in the world, else with what is waiting for them. */
  record(character: string): LogbookRecord;
  /**
   * R38: adds one match to a character's record. A character not in the
   * world (gone after a disconnect) gets it when they next log in.
   */
  addMatch(character: string, result: MatchResult): void;
  /**
   * R37: a crate note won. It becomes the lowest-numbered note the
   * character has not logged and is logged at once; its text opens in
   * their note reader. With all 12 logged, a blank page (null).
   */
  foundNote(character: string): number | null;
  /**
   * R40: a match closed (not ended early): its number (1 for the first)
   * and each human seat that stayed (name and final coin) go on the
   * best-nights board, which keeps the top 10. Returns the match number.
   */
  closeNight(seats: readonly { name: string; coin: number }[]): number;
  /**
   * R41: a character won the Marigold's ledger. If they have logged all
   * 12 notes and not read it yet, it is marked read and this returns true
   * (the caller plays the ending beat); otherwise it is ordinary cargo.
   */
  readLedger(character: string): boolean;
  /** R40: the best-nights board, highest first. */
  bestNights(): BestNight[];
  /** Opens the Logbook panel for a player in the world (R38): `/logbook-open` and the notice board. */
  show(player: EntityId): void;
  /** The game's sets, by content ID and name, for the panel and the Collector title: the module that owns them gives them once at start. */
  describeSets(sets: readonly { id: string; name: string }[]): void;
  /** R39: the titles a character has earned. */
  titles(character: string): Title[];
  /** R39: the title a character shows in standings, or null. */
  shownTitle(character: string): string | null;
}

declare module '@flagstone-engine/sim' {
  interface ModuleApis {
    logbook: LogbookApi;
  }
}
