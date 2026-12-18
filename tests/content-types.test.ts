import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { clientContent } from '@flagstone-engine/server';
import { scenario } from '@flagstone-engine/testkit';
import { expect, test } from 'vitest';
import { game, gameCopy } from './support/game-copy.ts';

/** One valid object of each auction content type (docs/content.md). */
const examples: Record<string, unknown> = {
  'content/items/example_items.json': [
    { id: 'ex_rope', name: 'Rope', weight: 6, value: 8, tags: ['cargo', 'smell_tar'] },
  ],
  'content/crate_size/ex_small.json': { name: 'small', rolls: 2, tare: 4, opening: 10, sprite: 'crate-night:spr_items' },
  'content/origin/ex_port.json': {
    name: 'Example port',
    stencil: 'EXAMPLE',
    manifest: [{ item: 'crate-night:ex_rope', weight: 1, min: 1, max: 2 }],
  },
  'content/lot_draw/ex_draw.json': {
    origins: [{ origin: 'crate-night:ex_port', weight: 1, maxPerRound: 1 }],
    sizes: [{ size: 'crate-night:ex_small', weight: 1 }],
  },
  'content/lines/ex_lines.json': { lines: [{ text: 'Counter is closed.', cue: 'closed' }] },
  'content/banter/ex_banter.json': { cue: 'wash', lines: ['Even money, {winner}.'] },
};

interface Report {
  errors: number;
  problems: { file?: string; code: string; message: string }[];
}
const validate = (dir: string): { status: number | null; report: Report } => {
  const r = spawnSync(process.execPath, [join(game, 'node_modules/@flagstone-engine/cli/dist/bin.js'), 'validate', dir, '--json'], {
    encoding: 'utf8',
  });
  return { status: r.status, report: JSON.parse(r.stdout) as Report };
};

test('validate accepts an example of each auction content type', () => {
  const r = validate(gameCopy(examples));
  expect(r.report.errors).toBe(0);
  // The hall's booths, stage and keepers' nooks are reached only by the module's transfers (TW1053 warnings).
  expect(r.report.problems.filter((p) => p.code !== 'TW1053')).toEqual([]);
  expect(r.status).toBe(0);
}, 60_000);

test.each([
  ['crate_size', 'content/crate_size/ex_small.json', { name: 'small', rolls: 2, tare: 4, sprite: 'crate-night:spr_items' }],
  ['origin', 'content/origin/ex_port.json', { name: 'Example port', stencil: null }],
  ['lot_draw', 'content/lot_draw/ex_draw.json', { sizes: [{ size: 'crate-night:ex_small', weight: 1 }] }],
  ['lines', 'content/lines/ex_lines.json', {}],
  ['banter', 'content/banter/ex_banter.json', { lines: ['Hm.'] }],
])('validate rejects a %s with a missing field', (_type, path, broken) => {
  const r = validate(gameCopy({ ...examples, [path]: broken }));
  expect(r.status).toBe(1);
  expect(r.report.errors).toBe(1);
  expect(JSON.stringify(r.report.problems[0])).toContain(path);
}, 60_000);

scenario('origin, lot_draw and quiet_crate content never reach the browser', async (t) => {
  const world = await t.startGame(gameCopy(examples));
  const { modules, project } = world.server;
  expect(modules.serverOnlyContent).toEqual(expect.arrayContaining(['origin', 'lot_draw', 'quiet_crate']));
  const sent = JSON.stringify(clientContent(project, 0, modules.contentTypes, modules.serverOnlyContent));
  expect(sent).toContain('crate-night:ex_small'); // crate sizes are public
  expect(sent).not.toContain('ex_port');
  expect(sent).not.toContain('ex_draw');
  expect(sent).not.toContain('EXAMPLE');
  for (const secret of ['origin_northfold', 'origin_unmarked', 'NORTHFOLD', 'SAFFRA', 'KETTLEMOUTH', 'LISLE', 'GULLROCK', 'lot_draw', 'quiet_crate']) expect(sent).not.toContain(secret);
});
