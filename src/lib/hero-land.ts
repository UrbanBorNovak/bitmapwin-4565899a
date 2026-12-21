/**
 * HERO LAND — the ground height of the homepage's Slovenia-shaped land.
 *
 * Real measured elevation (baked from slovenia-relief) with a level terrace under
 * every build, Guardian and tree, so nothing stands tilted or buried in a slope.
 * Positions are in plot steps from the land's middle (x east, z south), as in advent-voxels.
 */
import { BUILD_PLOTS, GUARDIAN_CLEAR, GUARDIAN_PLOTS, LAND_PITCHES, TREE_CLEAR, TREE_PLOTS } from "./advent-voxels";
import { SLOVENIA_DEPTH } from "./slovenia-outline";
import { HERO_RELIEF_B64, HERO_RELIEF_H, HERO_RELIEF_MAX_M, HERO_RELIEF_W } from "./slovenia-hero-relief-data";

const W = HERO_RELIEF_W, H = HERO_RELIEF_H;
let grid: Float32Array | null = null;

function load() {
  const raw = atob(HERO_RELIEF_B64);
  const g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = (raw.charCodeAt(i) / 255) ** 2 * HERO_RELIEF_MAX_M;
  return (grid = g);
}

const clamp = (v: number, hi: number) => (v < 0 ? 0 : v > hi ? hi : v);

/** Real elevation in metres under a point of the hero land. */
export function heroMetres(x: number, z: number) {
  const g = grid ?? load();
  const fx = clamp((x / LAND_PITCHES + 0.5) * (W - 1), W - 1);
  const fz = clamp((z / LAND_PITCHES / SLOVENIA_DEPTH + 0.5) * (H - 1), H - 1);
  const i = Math.min(W - 2, Math.floor(fx)), j = Math.min(H - 2, Math.floor(fz));
  const tx = fx - i, tz = fz - j;
  const at = (a: number, b: number) => g[b * W + a] ?? 0;
  return (at(i, j) * (1 - tx) + at(i + 1, j) * tx) * (1 - tz) + (at(i, j + 1) * (1 - tx) + at(i + 1, j + 1) * tx) * tz;
}

/** Untouched relief as a 0–1 rise (1 = the highest ground the data can hold). */
const rawRise = (x: number, z: number) => (heroMetres(x, z) / HERO_RELIEF_MAX_M) ** 1.1;

/** Half-width of a build's level terrace and how far a terrace blends back into the slope, in plot steps. */
export const BUILD_TERRACE = 0.5;
const BLEND = 0.3;

type Pad = { x: number; z: number; r: number; square: boolean; level: number };
let pads: Pad[] | null = null;

function loadPads() {
  const make = (p: readonly [number, number], r: number, square: boolean): Pad => {
    let sum = rawRise(p[0], p[1]);
    for (let a = 0; a < 8; a++) sum += rawRise(p[0] + Math.cos(a * Math.PI / 4) * r * 0.6, p[1] + Math.sin(a * Math.PI / 4) * r * 0.6);
    return { x: p[0], z: p[1], r, square, level: sum / 9 };
  };
  return (pads = [
    ...BUILD_PLOTS.map((p) => make(p, BUILD_TERRACE, true)),
    ...GUARDIAN_PLOTS.map((p) => make(p, GUARDIAN_CLEAR, false)),
    ...TREE_PLOTS.map((p) => make(p, TREE_CLEAR, false)),
  ]);
}

/** Ground height of the hero land as a 0–1 rise: real relief, level under every build, Guardian and tree. */
export function heroRise(x: number, z: number) {
  const raw = rawRise(x, z);
  let near: Pad | null = null, best = BLEND;
  for (const p of pads ?? loadPads()) {
    const dx = Math.abs(x - p.x), dz = Math.abs(z - p.z);
    const d = p.square ? Math.hypot(Math.max(0, dx - p.r), Math.max(0, dz - p.r)) : Math.hypot(dx, dz) - p.r;
    if (d < best) { best = d; near = p; }
  }
  if (!near) return raw;
  if (best <= 0) return near.level;
  const t = best / BLEND, s = t * t * (3 - 2 * t);
  return near.level + (raw - near.level) * s;
}
