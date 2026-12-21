/**
 * SLOVENIA RIVERS — the real rivers laid over the Oasis.
 *
 * The courses are turned into world points once, and stamped into a small
 * grid so the ground colour and the map can ask "how much river is here"
 * without measuring every line. Rivers are painted on the land; they are not
 * water a boat sails on.
 */
import { WORLD_UNITS } from "./player-state";
import { lonLatToWorld } from "./slovenia-relief";
import { SLOVENIA_RIVERS } from "./slovenia-rivers-data";

export type RiverCourse = { name: string; width: 1 | 2; points: readonly (readonly [number, number])[] };

let courses: RiverCourse[] | null = null;

/** Every river as world-space XZ points. */
export function riverCourses(): readonly RiverCourse[] {
  courses ??= SLOVENIA_RIVERS.map((river) => ({
    name: river.name,
    width: river.width,
    points: river.line.map(([lon, lat]) => {
      const spot = lonLatToWorld(lon, lat);
      return [spot.x, spot.z] as const;
    }),
  }));
  return courses;
}

const GRID = 1024;
const CELL = WORLD_UNITS / GRID;
/** Half-width of the painted band, in world units, per river width class. */
const REACH = [0, 0.5, 0.85] as const;
let wet: Uint8Array | null = null;

function stamp(grid: Uint8Array, x: number, z: number, reach: number) {
  const ci = (x + WORLD_UNITS / 2) / CELL;
  const cj = z / CELL;
  const span = Math.ceil(reach / CELL) + 1;
  for (let j = Math.floor(cj) - span; j <= Math.floor(cj) + span; j++) {
    if (j < 0 || j >= GRID) continue;
    for (let i = Math.floor(ci) - span; i <= Math.floor(ci) + span; i++) {
      if (i < 0 || i >= GRID) continue;
      const away = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) * CELL;
      const value = Math.round(255 * Math.max(0, Math.min(1, 1.25 - away / reach)));
      const at = j * GRID + i;
      if (value > grid[at]!) grid[at] = value;
    }
  }
}

function build() {
  const grid = new Uint8Array(GRID * GRID);
  for (const river of riverCourses()) {
    const reach = REACH[river.width];
    for (let n = 1; n < river.points.length; n++) {
      const a = river.points[n - 1]!;
      const b = river.points[n]!;
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * 0.5)));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        stamp(grid, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, reach);
      }
    }
  }
  return grid;
}

/** How much river covers a world point: 0 on dry land, 1 in mid-stream. */
export function riverAt(x: number, z: number) {
  wet ??= build();
  const fx = (x + WORLD_UNITS / 2) / CELL - 0.5;
  const fz = z / CELL - 0.5;
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= GRID - 1 || j >= GRID - 1) return 0;
  const a = wet[j * GRID + i]!;
  const b = wet[j * GRID + i + 1]!;
  const c = wet[(j + 1) * GRID + i]!;
  const d = wet[(j + 1) * GRID + i + 1]!;
  if (a + b + c + d === 0) return 0;
  const tx = fx - i;
  const tz = fz - j;
  return ((a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz) / 255;
}
