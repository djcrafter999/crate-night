import { readFileSync } from 'node:fs';
import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { SMELLS } from '../modules/auction/lots.ts';
import { game, gameWith, SHORT_MATCH } from './support/game-copy.ts';
import { type Bot, bots, startMatch, untilPhase } from './support/hall.ts';

const shortGame = (files: Record<string, unknown> = {}) => gameWith(SHORT_MATCH, files);

const quietCrate = (bot: Bot) => bot.entities().find((e) => e.name === 'The Quiet Crate');

for (const seed of [1, 2, 3, 4, 5, 6]) {
  scenario(`R28: the Quiet Crate reads 30 kg, no stencil, and smells of its contents (seed ${seed})`, async (t) => {
    const world = await t.startGame(shortGame(), { seed });
    const auction = world.server.modules.use('auction');
    const inventory = world.server.modules.use('inventory');
    const players = await bots(world, 4);
    await startMatch(world, players);
    await untilPhase(world, 'last_preview');
    await world.advance({ ticks: 2 });
    const m = auction.match()!;
    expect(m.round).toBe(2);
    expect(m.endsAt! - world.server.world.tick).toBeGreaterThan(390); // 20 s Preview, less the 2 ticks
    const [lot] = auction.lots();
    expect(auction.lots()).toHaveLength(1);
    const h = lot!.hints;
    expect(h).toMatchObject({ round: 2, lot: 1, size: 'large', stencil: 'no stencil', weight: 30, opening: 20 });
    const strongest = Math.min(
      ...[...lot!.contents.keys()].map((item) => SMELLS.indexOf(inventory.item(item)!.tags.find((x) => x.startsWith('smell_'))!.slice(6) as never)),
    );
    expect(h.smell).toBe(SMELLS[strongest]);
    // One roll of the Quiet Crate's own manifest, and the crate note it always holds (R37).
    expect(lot!.contents.size).toBe(2);
    expect(lot!.contents.get('crate-night:crate_note')).toBe(1);
    // The crate stands on the Last Lot stand with its hints, and the seats are out on the floor.
    const crate = quietCrate(players[0]!);
    expect(crate).toBeDefined();
    expect({ x: crate!.x, y: crate!.y }).toEqual({ x: 21, y: 18 });
    expect(crate!.components['auction:crate']).toMatchObject({ weight: 30, stencil: 'no stencil', where: 'plinth' });
    for (const b of players) expect(b.self().y).toBe(12);
    await untilPhase(world, 'last_call');
  }, 60_000);
}

scenario('R28: a Quiet Crate with two gold bars and its crate note inspects as 3 items', async (t) => {
  const quiet = JSON.parse(readFileSync(`${game}/content/quiet_crate/quiet_crate.json`, 'utf8')) as { manifest: { item: string }[] };
  const world = await t.startGame(
    shortGame({ 'content/quiet_crate/quiet_crate.json': { ...quiet, manifest: quiet.manifest.filter((r) => r.item === 'crate-night:gold_bar') } }),
    { seed: 9 },
  );
  const auction = world.server.modules.use('auction');
  const players = await bots(world, 4);
  await startMatch(world, players);
  await untilPhase(world, 'last_preview');
  await world.advance({ ticks: 2 });
  expect([...auction.lots()[0]!.contents]).toEqual([
    ['crate-night:gold_bar', 2],
    ['crate-night:crate_note', 1],
  ]);
  const p1 = players[0]!;
  expect((await p1.moveTo(22, 19)).ok).toBe(true);
  expect(await p1.intent('auction:inspect', { entity: quietCrate(p1)!.id })).toMatchObject({ ok: true });
  await world.advance({ ms: 2100 });
  expect(p1.events().filter((e) => e.name === 'auction:inspect').map((e) => e.data)).toEqual([{ round: 2, lot: 1, items: 3 }]);
  // The weight hint still reads 30 kg, though two gold bars weigh 24 kg and the crate 9.
  expect(auction.lots()[0]!.hints.weight).toBe(30);
}, 60_000);

scenario('The Prologue: at the Last Lot Preview every seat hears Vole\'s Last Lot line, then Harrow\'s', async (t) => {
  const read = <T>(path: string): T => JSON.parse(readFileSync(`${game}/content/${path}.json`, 'utf8')) as T;
  const vole = read<{ lines: string[] }>('banter/banter_lastlot').lines.map((l) => `Vole: ${l}`);
  const harrow = read<{ lines: { cue?: string; text: string }[] }>('lines/lines_harrow').lines;
  expect(vole).toHaveLength(3);
  expect(harrow.filter((l) => l.cue === 'lastlot')).toHaveLength(4);
  const world = await t.startGame(shortGame(), { seed: 3 });
  const players = await bots(world, 4);
  const onlooker = await world.bot('onlooker');
  await startMatch(world, players);
  await untilPhase(world, 'last_preview');
  await world.advance({ ticks: 2 });
  for (const b of players) {
    const said = b.heard().filter((l) => l.channel === 'system').map((l) => l.text);
    const at = said.findIndex((l) => vole.includes(l));
    expect(at, 'Vole introduces the Quiet Crate').toBeGreaterThanOrEqual(0);
    expect(said.filter((l) => vole.includes(l))).toHaveLength(1);
    expect(harrow.filter((l) => l.cue === 'lastlot').map((l) => l.text)).toContain(said[at + 1]);
    expect(said.filter((l) => l.startsWith('Harrow:'))).toHaveLength(1);
  }
  // System lines go to the match's seats only.
  expect(onlooker.heard().some((l) => l.text.startsWith('Harrow:'))).toBe(false);
  // Clicking Harrow in the gallery gives one of his Last Lot lines, never the parting line (M5).
  const clicker = players[0]!;
  const fig = clicker.find('Inspector Corwin Harrow')!;
  expect(fig).toBeDefined();
  const before = clicker.heard().filter((l) => l.text.startsWith('Harrow:')).length;
  for (let i = 0; i < 6; i++) {
    expect(await clicker.intent('auction:talk', { entity: fig.id })).toEqual({ ok: true });
    await world.advance({ ticks: 1 });
  }
  const told = clicker.heard().filter((l) => l.text.startsWith('Harrow:')).map((l) => l.text).slice(before);
  expect(told).toHaveLength(6);
  expect(told).not.toContain('Harrow: I shall be... elsewhere.');
}, 60_000);
