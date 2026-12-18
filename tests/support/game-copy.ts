import { cpSync, existsSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The game folder (the repository root). */
export const game = fileURLToPath(new URL('../..', import.meta.url));

/**
 * A copy of the game in a temporary folder with some files added or
 * replaced (paths relative to the game folder, JSON values written as
 * JSON). node_modules is linked, not copied.
 */
export function gameCopy(files: Readonly<Record<string, unknown>>): string {
  const root = mkdtempSync(join(tmpdir(), 'crate-night-'));
  for (const entry of ['flagstone.config.ts', 'package.json', 'tsconfig.json', 'content', 'modules', 'scripts'])
    if (existsSync(join(game, entry))) cpSync(join(game, entry), join(root, entry), { recursive: true });
  symlinkSync(join(game, 'node_modules'), join(root, 'node_modules'), 'dir');
  for (const [path, value] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`);
  }
  return root;
}
