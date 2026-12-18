import type { ChatApi } from '@flagstone-engine/chat/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { Blocker, type MapInstance, Name, OK, Position, PlayerControlled, reject, Sprite, Unsaved } from '@flagstone-engine/sim';
import { type auctionModule, FigureTag, type Lines, TalkIntent } from './shared.ts';

type Ctx = ServerContext<typeof auctionModule>;

/** Answers a click on a figure with a line for that player, or a refusal code. */
export type FigureVoice = (figure: string, player: EntityId, lines: Lines) => string | { reject: string };

/** The figures of the hall (`figure` placed entities): spawned in every instance of their map, clickable. */
export function figures(ctx: Ctx, chat: ChatApi) {
  const placed = ctx.placed('figure');
  const lines = ctx.content('lines');
  const voices = new Map<string, FigureVoice>();
  /** Per character and figure: the index of the last line it was told. */
  const told = new Map<string, number>();

  const spawnIn = (instance: MapInstance): void => {
    for (const f of placed) {
      if (f.mapId !== instance.mapId) continue;
      const id = instance.entities.create();
      instance.entities.set(id, Unsaved, {});
      instance.entities.set(id, Position, { x: f.entity.x, y: f.entity.y, floor: f.entity.floor, facing: 'south' });
      instance.entities.set(id, Sprite, { spriteId: f.props.sprite, animation: f.props.animation });
      instance.entities.set(id, Blocker, { movement: true, sight: false });
      instance.entities.set(id, Name, { name: f.props.name });
      instance.entities.set(id, FigureTag, { figure: f.entity.id, lines: f.props.lines ?? null });
    }
  };
  for (const instance of ctx.world.instances.list()) spawnIn(instance);
  ctx.onInstanceCreated(spawnIn);

  /** The next line in order for this player, starting at a seeded place, or at the first for a set said in order (tips cycle, never repeating back to back). */
  const nextLine = (figure: string, player: EntityId, set: Lines, cue?: string): string | undefined => {
    const pool = set.lines.filter((l) => cue === undefined || l.cue === cue);
    if (pool.length === 0) return undefined;
    const character = ctx.world.instanceOf(player)?.entities.get(player, PlayerControlled)?.characterId ?? String(player);
    const key = `${character}/${figure}/${cue ?? ''}`;
    const last = told.get(key);
    const next = last === undefined ? (set.inOrder ? 0 : ctx.world.rng.int(0, pool.length - 1)) : (last + 1) % pool.length;
    told.set(key, next);
    return pool[next]?.text;
  };

  ctx.intent(TalkIntent, (instance, player, { entity }) => {
    const tag = instance.entities.get(entity as EntityId, FigureTag);
    const me = instance.entities.get(player, Position);
    const at = instance.entities.get(entity as EntityId, Position);
    if (tag === undefined || tag.lines === null || me === undefined || at === undefined) return reject('not_a_figure');
    const set = lines.get(tag.lines);
    if (set === undefined) return reject('not_a_figure');
    const voice = voices.get(tag.figure);
    const said = voice === undefined ? nextLine(tag.figure, player, set) : voice(tag.figure, player, set);
    if (said === undefined) return reject('nothing_to_say');
    if (typeof said !== 'string') return reject(said.reject);
    chat.system(said, [player]);
    return OK;
  });

  return {
    /** Lets the module decide what a figure says (Vole only between lots, Penhallow by phase). */
    voice(figure: string, v: FigureVoice): void {
      voices.set(figure, v);
    },
    nextLine,
    /** R41: takes a figure out of one instance (Harrow after the ending beat); other copies keep theirs. */
    remove(instance: MapInstance, figure: string): void {
      for (const e of instance.entities.with(FigureTag)) if (instance.entities.get(e, FigureTag)?.figure === figure) instance.entities.destroy(e);
    },
    /** A line of a set by cue, in order per player. */
    line(set: string, figure: string, player: EntityId, cue?: string): string | undefined {
      const s = lines.get(set);
      return s === undefined ? undefined : nextLine(figure, player, s, cue);
    },
  };
}
