import type { ChatApi } from '@flagstone-engine/chat/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { type MapInstance, OK, PlayerControlled, Position, reject } from '@flagstone-engine/sim';
import type { Effects } from './fx.ts';
import type { Match, MatchParts } from './match.ts';
import { type auctionModule, CollectorEvent, type GameSet } from './shared.ts';
import { tagsAt } from './tiles.ts';

type Ctx = ServerContext<typeof auctionModule>;
const SELLING = new Set(['sell_break', 'last_call']);

/** One set as a player's panel shows it: which of its items they hold. */
export interface SetView {
  id: string;
  name: string;
  bonus: number;
  pays: number;
  items: { id: string; name: string; value: number; held: boolean }[];
}

/** "a and b", "a, b and c". */
const and = (list: readonly string[]): string => (list.length < 2 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);

/**
 * The collector's table (R34): during Sell breaks and Last Call a seat on
 * a `collector` tile gets the collector's panel, and Oyelaran names the
 * set it is closest to and what it lacks. Selling a set takes one of each
 * of its items and pays their values plus the bonus.
 */
export function collectorPart(
  ctx: Ctx,
  hall: MapInstance,
  chat: ChatApi,
  fx: Effects,
  oyelaran: (player: EntityId, cue: string) => string | undefined,
  match: () => Match | null,
): MatchParts & { update(): void; sell(player: EntityId, set: string): ReturnType<typeof reject> | typeof OK; hintLine(player: EntityId): string | undefined } {
  const inventory = ctx.use('inventory');
  const sets = [...ctx.content('set').entries()] as [string, GameSet][];
  /** What each open panel last showed, so it is sent only on a change. */
  const shown = new Map<EntityId, string>();
  const onTable = new Set<EntityId>();

  const selling = (): boolean => {
    const m = match();
    return m !== null && SELLING.has(m.phase);
  };
  const viewOf = (player: EntityId): SetView[] =>
    sets.map(([id, s]) => {
      const items = s.items.map((item) => {
        const def = inventory.item(item);
        return { id: item, name: def?.name ?? item, value: def?.value ?? 0, held: inventory.count(player, item) > 0 };
      });
      return { id, name: s.name, bonus: s.bonus, pays: items.reduce((n, i) => n + i.value, 0) + s.bonus, items };
    });
  /** The set with the most items held (ties: the one that pays more), and what it lacks; null when nothing of any set is held. */
  const closest = (player: EntityId): { set: SetView; missing: string[] } | null => {
    const best = viewOf(player)
      .map((set) => ({ set, held: set.items.filter((i) => i.held).length }))
      .filter((x) => x.held > 0)
      .sort((a, b) => b.held - a.held || b.set.pays - a.set.pays)[0];
    return best === undefined ? null : { set: best.set, missing: best.set.items.filter((i) => !i.held).map((i) => i.name.toLowerCase()) };
  };
  const say = (player: EntityId, cue: string, values: Record<string, string> = {}): string | undefined =>
    oyelaran(player, cue)?.replace(/\{(\w+)\}/g, (all, k: string) => values[k] ?? all);
  const tell = (player: EntityId, cue: string, values: Record<string, string> = {}): void => {
    const line = say(player, cue, values);
    if (line !== undefined) chat.system(line, [player]);
  };
  /** Oyelaran's hint: the closest set and what it lacks, that it is ready, or that nothing in the bag is hers. */
  const hintLine = (player: EntityId): string | undefined => {
    const c = closest(player);
    if (c === null) return say(player, 'nothing');
    if (c.missing.length === 0) return say(player, 'ready', { set: c.set.name });
    return say(player, 'hint', { set: c.set.name, missing: and(c.missing) });
  };
  const hint = (player: EntityId): void => {
    const line = hintLine(player);
    if (line !== undefined) chat.system(line, [player]);
  };
  const close = (player: EntityId): void => {
    if (shown.delete(player)) ctx.notify(CollectorEvent, { open: false, sets: [] }, [player]);
  };

  return {
    hintLine,
    update() {
      const m = match();
      for (const player of hall.entities.with(PlayerControlled)) {
        const p = hall.entities.get(player, Position);
        const here = p !== undefined && tagsAt(hall, p.x, p.y, p.floor).includes('collector');
        const arrived = here && !onTable.has(player);
        if (here) onTable.add(player);
        else onTable.delete(player);
        if (here && selling() && m?.seatOf(player) !== undefined) {
          const sets = viewOf(player);
          const key = JSON.stringify(sets);
          if (shown.get(player) !== key) {
            shown.set(player, key);
            ctx.notify(CollectorEvent, { open: true, sets }, [player]);
          }
          if (arrived) hint(player);
        } else {
          close(player);
          if (arrived) tell(player, 'closed');
        }
      }
      for (const player of [...shown.keys()]) if (!hall.entities.exists(player)) shown.delete(player);
    },
    sell(player, id) {
      const m = match();
      const seat = m?.seatOf(player);
      const p = hall.entities.get(player, Position);
      if (m === null || seat === undefined) return reject('not_seated');
      if (!selling()) return reject('collector_closed');
      if (p === undefined || !tagsAt(hall, p.x, p.y, p.floor).includes('collector')) return reject('not_at_table');
      const set = viewOf(player).find((s) => s.id === id);
      if (set === undefined) return reject('no_such_set');
      if (set.items.some((i) => !i.held)) return reject('set_incomplete');
      // R34: one of each item, and nothing else; paid the items' values plus the bonus.
      for (const i of set.items) inventory.take(player, i.id, 1);
      inventory.addCurrency(player, set.pays);
      seat.setsSold.push(id);
      fx.play('crate-night:snd_coin', player, [player]);
      tell(player, 'sold', { set: set.name });
      return OK;
    },
    entered(_m, phase) {
      if (!SELLING.has(phase)) for (const player of [...shown.keys()]) close(player);
    },
    ended() {
      for (const player of [...shown.keys()]) close(player);
    },
  };
}
