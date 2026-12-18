import { tileProperties } from '@flagstone-engine/schema';
import type { MapInstance } from '@flagstone-engine/sim';

/** Tags of every tile at a cell (all layers), from the map's tilesets. */
export function tagsAt(instance: MapInstance, x: number, y: number, floor = 0): string[] {
  const out: string[] = [];
  for (const layer of instance.map.meta.layers) {
    const gid = instance.tileAt(x, y, floor, layer.id);
    if (gid !== 0) out.push(...tileProperties(instance.world.project, instance.map, gid).tags);
  }
  return out;
}

/** Every cell of a map carrying a tag, sorted west to east, then north to south. */
export function cellsTagged(instance: MapInstance, tag: string, floor = 0): { x: number; y: number; floor: number }[] {
  const out: { x: number; y: number; floor: number }[] = [];
  const { width, height } = instance.map.meta;
  for (let x = 0; x < width; x++) for (let y = 0; y < height; y++) if (tagsAt(instance, x, y, floor).includes(tag)) out.push({ x, y, floor });
  return out;
}
