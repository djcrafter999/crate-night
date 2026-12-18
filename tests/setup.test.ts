import { fileURLToPath } from 'node:url';
import { Bag } from '@flagstone-engine/inventory/shared';
import type { EntityId } from '@flagstone-engine/schema';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';

const game = fileURLToPath(new URL('..', import.meta.url));

scenario('a new character has a 30-slot bag, no coin, and no RPG intents', async (t) => {
  const world = await t.startGame(game);
  const inventory = world.server.modules.use('inventory');
  const alice = await world.bot('alice');
  const id = alice.self().id as EntityId;
  expect(alice.mapId()).toBe('crate-night:quay');
  expect([alice.self().x, alice.self().y]).toEqual([20, 12]);
  expect(alice.self().get(Bag)?.slots).toHaveLength(30);
  expect(inventory.currency(id)).toBe(0);
  expect(inventory.config.currency.name).toBe('coin');
  // Trade, parties, quests and combat are not in the game (design.md, Multiplayer).
  for (const [intent, data] of [
    ['trade:request', { player: 'bob' }],
    ['parties:invite', { player: 'bob' }],
    ['quests:abandon', { quest: 'crate-night:none' }],
    ['combat:target', { entity: id }],
  ] as const) {
    const result = await alice.intent(intent, data);
    expect(result, intent).toMatchObject({ ok: false, code: 'unknown_intent' });
  }
});
