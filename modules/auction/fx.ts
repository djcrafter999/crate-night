import type {} from '@flagstone-engine/audio/shared';
import type {} from '@flagstone-engine/particles/shared';
import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import type { auctionModule, Band } from './shared.ts';

type Ctx = ServerContext<typeof auctionModule>;

/** The Reveal's burst by band (R23): gold for a jackpot, a grey puff for a disaster, splinters otherwise. */
export const BURSTS: Record<Band, string> = {
  jackpot: 'crate-night:p_jackpot',
  good: 'crate-night:p_splinters',
  wash: 'crate-night:p_splinters',
  loss: 'crate-night:p_splinters',
  disaster: 'crate-night:p_dud',
  passed: 'crate-night:p_splinters',
};

/** The crowd's answer to a Reveal by band (content.md, Sounds): none for a good lot or a wash. */
export const CROWD: Partial<Record<Band, string>> = {
  jackpot: 'crate-night:snd_cheer',
  loss: 'crate-night:snd_groan',
  disaster: 'crate-night:snd_gasp',
  passed: 'crate-night:snd_gasp',
};

/**
 * The match's effects (content.md, Particles, Sounds): bursts and steady
 * emitters through the particles module and sounds through the audio module
 * when they are on, addressed to the hall copy
 * the entity stands in (never map-wide). Without the module they do nothing.
 */
export function effects(ctx: Ctx) {
  const particles = ctx.has('particles') ? ctx.use('particles') : undefined;
  const audio = ctx.has('audio') ? ctx.use('audio') : undefined;
  return {
    /** Plays a sound to these players only (the match's seats, or one player), at an entity or nowhere in particular. */
    play: (id: string, at: EntityId | null, to: readonly EntityId[]): void => {
      if (to.length > 0) audio?.play(id, at, to);
    },
    burst: (id: string, at: EntityId): void => {
      particles?.burst(id, at);
    },
    attach: (at: EntityId, id: string): void => {
      particles?.attach(at, id);
    },
    detach: (at: EntityId, id: string): void => {
      particles?.detach(at, id);
    },
  };
}
export type Effects = ReturnType<typeof effects>;
