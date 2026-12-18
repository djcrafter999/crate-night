import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { game } from './support/game-copy.ts';

const read = <T>(path: string): T => JSON.parse(readFileSync(`${game}/${path}`, 'utf8')) as T;
const items = read<{ id: string; sprite: string; animation: string }[]>('content/items/cargo.json');
const sheet = read<{ image: string; frameWidth: number; animations: Record<string, { frames: number[] }> }>('content/sprites/spr_items.sprite.json');

test('every item names an existing icon on crate-night:spr_items, its own', () => {
  expect(items).toHaveLength(42);
  for (const it of items) {
    expect(it.sprite, it.id).toBe('crate-night:spr_items');
    expect(sheet.animations[it.animation], it.id).toBeDefined();
    expect(it.animation, it.id).toBe(it.id);
  }
  // 42 icons, the coin and a bundle: no two items share a frame.
  const frames = items.map((it) => sheet.animations[it.animation]!.frames[0]);
  expect(new Set(frames).size).toBe(42);
  const png = readFileSync(`${game}/content/sprites/${sheet.image}`);
  expect(png.readUInt32BE(16)).toBe(sheet.frameWidth * 44);
});
