/** Which inscribed builds are drawn from afar: the nearest few within reach of the visitor. */
import { WORLD_GRID, cellX, cellZ } from "@/lib/player-state";

/** World units; one BITMAP is 0.85 across, so this is roughly 130 BITMAPs. */
export const FAR_BUILD_REACH = 110;
export const FAR_BUILD_MAX = 6;

export function farBuildsNear(heights: readonly number[], x: number, z: number, reach = FAR_BUILD_REACH, max = FAR_BUILD_MAX): number[] {
  const found: { height: number; d: number }[] = [];
  for (const height of new Set(heights)) {
    if (!Number.isInteger(height) || height < 0 || height >= WORLD_GRID * WORLD_GRID) continue;
    const d = Math.hypot(cellX(height % WORLD_GRID) - x, cellZ(Math.floor(height / WORLD_GRID)) - z);
    if (d <= reach) found.push({ height, d });
  }
  return found.sort((a, b) => a.d - b.d || a.height - b.height).slice(0, Math.max(0, max)).map((f) => f.height);
}
