import type {} from '@flagstone-engine/audio/shared';
import type {} from '@flagstone-engine/chat/shared';
import { defineServer } from '@flagstone-engine/server';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, OK, PlayerControlled } from '@flagstone-engine/sim';
import { type BestNight, EMPTY_RECORD, earnedTitles, TITLES, withNights, type LogbookApi, LogbookEvent, type LogbookRecord, logbookModule, type MatchResult, NoteFound, OpenIntent, Record, RecordSchema } from './shared.ts';

/** A change waiting for a character who is not in the world: a match (R38) or a note found (R37). */
type Pending = { match: MatchResult } | { note: number } | { ledger: true };
const apply = (r: LogbookRecord, p: Pending): LogbookRecord =>
  'match' in p ? withMatch(r, p.match) : 'note' in p ? { ...r, notes: [...r.notes, p.note] } : { ...r, ledgerRead: true };

/** R37: the lowest note number from 1 to 12 not yet logged, or null with all 12. */
export function nextNote(notes: readonly number[]): number | null {
  for (let n = 1; n <= 12; n++) if (!notes.includes(n)) return n;
  return null;
}

/** R38: a record with one more match. */
export function withMatch(r: LogbookRecord, m: MatchResult): LogbookRecord {
  const sets = { ...r.sets };
  for (const s of m.sets) sets[s] = (sets[s] ?? 0) + 1;
  return {
    ...r,
    matches: r.matches + 1,
    wins: r.wins + (m.won ? 1 : 0),
    bestNight: Math.max(r.bestNight, m.coin),
    bestLot: m.bestLot === null ? r.bestLot : r.bestLot === null ? m.bestLot : Math.max(r.bestLot, m.bestLot),
    sets,
  };
}

export const logbook = defineServer(logbookModule, (ctx): LogbookApi => {
  const { world } = ctx;
  /** Results waiting for characters who were not in the world at their match's Closing, in the module's store. */
  const pendingKey = (character: string) => `pending:${character}`;
  const pending = (character: string): Pending[] => (ctx.store.get(pendingKey(character)) as Pending[] | undefined) ?? [];
  const notes = [...ctx.content('note').values()];

  /** The character's entity and instance while they are in the world (lingering included). */
  const find = (character: string): { instance: MapInstance; entity: EntityId } | undefined => {
    for (const p of ctx.players()) {
      const instance = world.instanceOf(p.entity);
      if (instance?.entities.get(p.entity, PlayerControlled)?.characterId === character) return { instance, entity: p.entity };
    }
    return undefined;
  };
  const read = (instance: MapInstance, entity: EntityId): LogbookRecord => instance.entities.get(entity, Record) ?? EMPTY_RECORD;

  const record = (character: string): LogbookRecord => {
    const at = find(character);
    return pending(character).reduce(apply, at === undefined ? EMPTY_RECORD : read(at.instance, at.entity));
  };
  /** Applies a change to the character's saved record now, or keeps it for their next login. */
  const change = (character: string, p: Pending): void => {
    const at = find(character);
    if (at === undefined) ctx.store.set(pendingKey(character), [...pending(character), p]);
    else at.instance.entities.set(at.entity, Record, apply(read(at.instance, at.entity), p));
  };

  // A character entering the world gets the results that waited for them.
  ctx.onPlayerEnter((instance, entity) => {
    const character = instance.entities.get(entity, PlayerControlled)?.characterId;
    if (character === undefined) return;
    const waiting = pending(character);
    if (waiting.length === 0) return;
    instance.entities.set(entity, Record, waiting.reduce(apply, read(instance, entity)));
    ctx.store.delete(pendingKey(character));
  });

  /** R40: the best-nights board and the count of closed matches, in the module's store (they survive a restart). */
  const bestNights = (): BestNight[] => (ctx.store.get('best') as BestNight[] | undefined) ?? [];
  /** The game's sets: the auction module, which owns them, gives them (describeSets). */
  let allSets: readonly { id: string; name: string }[] = [];
  const setName = (id: string): string => allSets.find((x) => x.id === id)?.name ?? id;
  const titles = (character: string) => earnedTitles(record(character), allSets.map((x) => x.id));
  /** R38: the Logbook panel, to one player in the world. */
  const show = (player: EntityId): void => {
    const instance = world.instanceOf(player);
    const pc = instance?.entities.get(player, PlayerControlled);
    if (instance === undefined || pc === undefined) return;
    const r = record(pc.characterId);
    ctx.notify(
      LogbookEvent,
      {
        name: ctx.players().find((p) => p.entity === player)?.name ?? '',
        record: r,
        titles: titles(pc.characterId),
        best: bestNights(),
        notes: r.notes.flatMap((n) => notes.filter((x) => x.number === n).map((x) => ({ number: x.number, act: x.act, text: x.text }))),
        sets: Object.entries(r.sets)
          .map(([id, times]) => ({ name: setName(id), times }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      },
      [player],
    );
  };
  ctx.intent(OpenIntent, (_instance, player) => {
    show(player);
    return OK;
  });
  ctx.command({
    name: 'logbook-open',
    aliases: ['logbook'],
    role: 'player',
    usage: '',
    description: 'Open your Logbook: matches, wins, best night, best lot, sets sold and the crate notes found (R38).',
    run: (_args, actor) => {
      const player = ctx.players().find((p) => p.online && p.account === actor.name);
      if (player === undefined) return { ok: false, output: 'You are not in the world.' };
      show(player.entity);
      return { ok: true, output: 'You open your logbook.' };
    },
  });

  // R39: choosing an earned title to show in standings (no name: show none).
  ctx.command({
    name: 'logbook-title',
    aliases: ['title'],
    role: 'player',
    usage: '[title]',
    description: `Show an earned title in standings: ${TITLES.join(', ')}. With no title, show none (R39).`,
    run: (args, actor) => {
      const player = ctx.players().find((p) => p.online && p.account === actor.name);
      const at = player === undefined ? undefined : find(world.instanceOf(player.entity)?.entities.get(player.entity, PlayerControlled)?.characterId ?? '');
      if (player === undefined || at === undefined) return { ok: false, output: 'You are not in the world.' };
      const character = at.instance.entities.get(at.entity, PlayerControlled)!.characterId;
      const wanted = args.join(' ').trim();
      const r = read(at.instance, at.entity);
      if (wanted === '') {
        at.instance.entities.set(at.entity, Record, { ...r, title: null });
        return { ok: true, output: 'You show no title.' };
      }
      const title = TITLES.find((t) => t.toLowerCase() === wanted.toLowerCase());
      if (title === undefined) return { ok: false, output: `No title called "${wanted}". The titles: ${TITLES.join(', ')}.` };
      if (!titles(character).includes(title)) return { ok: false, output: `You have not earned ${title} yet.` };
      at.instance.entities.set(at.entity, Record, { ...r, title });
      return { ok: true, output: `You now show the title ${title}.` };
    },
  });

  // For captures and playtests: an admin sets fields of a player's record, as JSON (`/logbook-set capture {"wins":10}`).
  ctx.command({
    name: 'logbook-set',
    role: 'admin',
    usage: '<player> <json>',
    description: "Set fields of an online player's logbook record, for captures and playtests.",
    run: (args) => {
      const [name, ...rest] = args;
      const player = ctx.players().find((p) => p.online && p.name === name);
      const instance = player === undefined ? undefined : world.instanceOf(player.entity);
      if (player === undefined || instance === undefined) return { ok: false, output: `No player ${name ?? ''} online.` };
      const parsed = RecordSchema.partial().safeParse((() => {
        try {
          return JSON.parse(rest.join(' '));
        } catch {
          return null;
        }
      })());
      if (!parsed.success) return { ok: false, output: 'Give the fields as JSON, such as {"wins":10,"title":"Regular"}.' };
      instance.entities.set(player.entity, Record, { ...read(instance, player.entity), ...parsed.data });
      return { ok: true, output: `Set ${Object.keys(parsed.data).join(', ')} for ${name}.` };
    },
  });

  return {
    config: ctx.config,
    show,
    describeSets(sets) {
      allSets = [...sets];
    },
    titles,
    bestNights,
    readLedger(character) {
      const r = record(character);
      if (r.ledgerRead || new Set(r.notes).size < 12) return false;
      change(character, { ledger: true });
      return true;
    },
    closeNight(seats) {
      const match = ((ctx.store.get('matches') as number | undefined) ?? 0) + 1;
      ctx.store.set('matches', match);
      ctx.store.set('best', withNights(bestNights(), seats.map((s) => ({ name: s.name, coin: s.coin, match }))));
      return match;
    },
    shownTitle(character) {
      return record(character).title;
    },
    record,
    addMatch(character, result) {
      const before = titles(character);
      change(character, { match: result });
      // R39: a title earned at Closing is named to its player (one who is gone sees it in the Logbook).
      const at = find(character);
      const fresh = titles(character).filter((t) => !before.includes(t));
      if (at !== undefined && fresh.length > 0 && ctx.has('chat'))
        for (const t of fresh) ctx.use('chat').system(`Title earned: ${t}. Choose it with /title ${t}.`, [at.entity]);
    },
    foundNote(character) {
      const number = nextNote(record(character).notes);
      if (number !== null) change(character, { note: number });
      const at = find(character);
      if (at !== undefined) {
        const note = notes.find((n) => n.number === number);
        ctx.notify(
          NoteFound,
          number === null || note === undefined ? { number: null, act: null, text: 'A blank page. Whoever wrote the others has nothing more to say.' } : { number, act: note.act, text: note.text },
          [at.entity],
        );
        // Paper unfolding, to the finder only (content.md, Sounds).
        if (ctx.has('audio')) ctx.use('audio').play('crate-night:snd_note', null, [at.entity]);
      }
      return number;
    },
  };
});
