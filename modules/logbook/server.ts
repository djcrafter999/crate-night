import { defineServer } from '@flagstone-engine/server';
import type { EntityId } from '@flagstone-engine/schema';
import { type MapInstance, PlayerControlled } from '@flagstone-engine/sim';
import { EMPTY_RECORD, type LogbookApi, type LogbookRecord, logbookModule, type MatchResult, Record } from './shared.ts';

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
  const pending = (character: string): MatchResult[] => (ctx.store.get(pendingKey(character)) as MatchResult[] | undefined) ?? [];

  /** The character's entity and instance while they are in the world (lingering included). */
  const find = (character: string): { instance: MapInstance; entity: EntityId } | undefined => {
    for (const p of ctx.players()) {
      const instance = world.instanceOf(p.entity);
      if (instance?.entities.get(p.entity, PlayerControlled)?.characterId === character) return { instance, entity: p.entity };
    }
    return undefined;
  };
  const read = (instance: MapInstance, entity: EntityId): LogbookRecord => instance.entities.get(entity, Record) ?? EMPTY_RECORD;

  // A character entering the world gets the results that waited for them.
  ctx.onPlayerEnter((instance, entity) => {
    const character = instance.entities.get(entity, PlayerControlled)?.characterId;
    if (character === undefined) return;
    const waiting = pending(character);
    if (waiting.length === 0) return;
    instance.entities.set(entity, Record, waiting.reduce(withMatch, read(instance, entity)));
    ctx.store.delete(pendingKey(character));
  });

  return {
    config: ctx.config,
    record(character) {
      const at = find(character);
      return pending(character).reduce(withMatch, at === undefined ? EMPTY_RECORD : read(at.instance, at.entity));
    },
    addMatch(character, result) {
      const at = find(character);
      if (at === undefined) ctx.store.set(pendingKey(character), [...pending(character), result]);
      else at.instance.entities.set(at.entity, Record, withMatch(read(at.instance, at.entity), result));
    },
  };
});
