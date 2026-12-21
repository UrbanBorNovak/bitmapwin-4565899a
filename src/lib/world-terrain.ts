/**
 * WORLD TERRAIN — Slovenia's real relief, carrying real BITMAP block activity.
 *
 * The broad shape of the land is the real country: `slovenia-relief` holds the
 * measured elevation and this module stands it up under the whole world. On
 * top of that every district adds its own small rise:
 *
 * Every district's ground height comes from how busy its block actually was:
 * the transaction count in `block_stats` (real block data for heights
 * 0…839,999). Busy blocks stand up as mesas and ridges, quiet blocks stay flat
 * plain. The field is the sum of two scales:
 *
 *   • MACRO — one sample every 16 BITMAPs, interpolated. Broad highlands and
 *     basins, gentle enough to walk and drive up.
 *   • MICRO — per-BITMAP relief on top, so a single busy block still reads as
 *     its own rise inside a region.
 *
 * Elevation is authoritative for presentation and traversal: `groundY(x, z)` is
 * the surface every avatar, ride and camera sits on. Player physics keep `y` as
 * height ABOVE the ground, so jumping, flying and falling are unchanged — the
 * renderer adds the terrain under them.
 *
 * Real rows stream in around the player in batches; until a row has arrived (or
 * for heights beyond the dataset) a deterministic fallback keeps the land shape
 * identical on every client, so nobody ever stands on different ground.
 */

import { useSyncExternalStore } from "react";
import { STRIDE, WORLD_CELL, WORLD_GRID, WORLD_UNITS } from "./player-state";
import { BLOCK_STATS_MAX_HEIGHT, fetchBlockStatsMany } from "./block-stats";
import { riverChannelAt } from "./slovenia-rivers";
import { ADRIATIC, RIVERS, isleRise, seaDepthAt, seaShelfAt, type SeaMass } from "./world-sea";
import { RELIEF_MAX_M, elevationMetres } from "./slovenia-relief";
import { PLAZA } from "./world-landmarks";
import { subscribeTerrainModels, terrainModelTop } from "./world-terrain-models";

/** Spacing of the broad-relief lattice, in BITMAPs. */
const MACRO = 10;
/**
 * Tallest broad highland, in world units. Kept to a handful of avatar strides:
 * high enough to read as real hills you climb, low enough that scenery standing
 * on the base plane still sits on the land.
 */
const MACRO_AMP = STRIDE * 2.2;
/** Extra rise a single busy BITMAP adds. */
const MICRO_AMP = STRIDE * 0.8;
/** How deep the sea floor drops below the water line. */
const SEA_DROP = STRIDE * 1.6;
/** Transaction count that counts as a fully busy block. */
const BUSY_TX = 3200;

/** Tallest rise the block activity alone adds on top of the real relief. */
export const BLOCK_RELIEF = MACRO_AMP + MICRO_AMP;
/**
 * World units of height per real metre of Slovenian elevation. The map is
 * about 294 m per world unit across, so this stands the mountains at roughly a
 * third of their true steepness: the Alps tower over the plains, yet every
 * slope stays ground you can walk and drive up.
 */
export const RELIEF_PER_METRE = STRIDE * 0.1;
/** Metres of real elevation that count as fully high ground for nature. */
const HIGH_GROUND_M = 1600;

/** Highest point the land ever reaches — used for shading and map ranges. */
export const MAX_RELIEF = RELIEF_MAX_M * RELIEF_PER_METRE + BLOCK_RELIEF;

/** height → activity 0…1, real rows only. */
const real = new Map<number, number>();
/** Heights whose real row has arrived, or was confirmed absent. */
const settled = new Set<number>();
/** Latest visible window, nearest cells first. Replaced as the player travels. */
let pending: number[] = [];
const pendingSet = new Set<number>();
const fetching = new Set<number>();

let version = 0;
const listeners = new Set<() => void>();

function bump() {
  version += 1;
  for (const listener of listeners) listener();
}

export function terrainVersion() {
  return version;
}

export function subscribeTerrain(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// An inscribed landform arriving changes the walk surface, so everything that
// stands on the ground rebuilds exactly as it does for new block rows.
subscribeTerrainModels(bump);

/** How many real block rows the terrain is currently shaped by. */
export function terrainRowsLoaded() {
  return real.size;
}

const clamp = (value: number, min: number, max: number) =>
  value < min ? min : value > max ? max : value;

/** Stable pseudo-random 0…1 — identical on every client, forever. */
function hash(n: number) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Stand-in activity for a district whose row has not arrived (or does not
 * exist). Later blocks trend busier, exactly like the real chain, so the
 * fallback blends into the real data instead of contradicting it.
 */
function fallbackActivity(height: number) {
  const era = clamp(height / 900_000, 0, 1);
  const noise = hash(height) * 0.55 + hash(Math.floor(height / MACRO) + 7.3) * 0.45;
  return clamp(0.18 + era * 0.42 + (noise - 0.5) * 0.5, 0, 1);
}

/** Real transaction count of a district, when the row has streamed in. */
export function districtActivity(height: number): number | null {
  return real.get(height) ?? null;
}

function activityOfCell(col: number, row: number) {
  const c = clamp(col, 0, WORLD_GRID - 1);
  const r = clamp(row, 0, WORLD_GRID - 1);
  const height = r * WORLD_GRID + c;
  return real.get(height) ?? fallbackActivity(height);
}

function macroActivity(mi: number, mj: number) {
  return activityOfCell(mi * MACRO, mj * MACRO);
}

const smooth = (t: number) => t * t * (3 - 2 * t);

function bilinear(
  fx: number,
  fz: number,
  sample: (i: number, j: number) => number,
) {
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const tx = smooth(fx - i);
  const tz = smooth(fz - j);
  const a = sample(i, j);
  const b = sample(i + 1, j);
  const c = sample(i, j + 1);
  const d = sample(i + 1, j + 1);
  return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
}

/** How far the flat bank around a lake reaches before the slopes resume, in lake radii. */
const BANK_REACH = 1.6;
/** The genesis plaza stands on a level terrace this wide (BITMAPs), easing out over the same again. */
const PLAZA_FLAT = WORLD_CELL * 14;

/** How far a lake island's crown stands above its water. */
const ISLE_HEIGHT = STRIDE * 6;

const lakeLevels = new Map<number, number>();

/** Real ground under a point, in world units, before lakes or the plaza level it. */
function reliefY(x: number, z: number) {
  return elevationMetres(x, z) * RELIEF_PER_METRE;
}

/** The height a lake's water stands at: the real ground under its middle. */
function lakeLevel(sea: SeaMass) {
  if (sea === ADRIATIC) return 0;
  let level = lakeLevels.get(sea.id);
  if (level === undefined) {
    level = reliefY(sea.x, sea.z);
    lakeLevels.set(sea.id, level);
  }
  return level;
}

let plazaLevel: number | null = null;

/**
 * Slovenia's relief with the two places that must stay level cut into it: the
 * genesis plaza, and the lakes with a flat bank around each so water never
 * hangs on a mountainside. `depth` is 0 on land and rises into open water.
 */
function shapedRelief(x: number, z: number) {
  let land = reliefY(x, z);
  const fromPlaza = Math.hypot(x - PLAZA.x, z - PLAZA.z);
  if (fromPlaza < PLAZA_FLAT * 2) {
    plazaLevel ??= reliefY(PLAZA.x, PLAZA.z);
    land = plazaLevel + (land - plazaLevel) * smooth(clamp(fromPlaza / PLAZA_FLAT - 1, 0, 1));
  }
  const shelf = seaShelfAt(x, z, BANK_REACH);
  if (shelf) {
    const level = lakeLevel(shelf.sea);
    if (shelf.ratio < 1) {
      const rise = isleRise(shelf.sea, x, z);
      if (rise > 0) return { land: level + rise * ISLE_HEIGHT, depth: 0 };
      const hit = seaDepthAt(x, z);
      return { land: level, depth: hit ? hit.depth : 0 };
    }
    const out = smooth((shelf.ratio - 1) / (BANK_REACH - 1));
    land = level + (land - level) * out;
  }
  const hit = seaDepthAt(x, z);
  if (!hit || hit.sea === RIVERS) {
    // A river channel: the bed lies under the river's own water level, and
    // the banks ease from that level back to the natural land.
    const river = riverChannelAt(x, z);
    if (river) {
      const level = river.metres * RELIEF_PER_METRE;
      if (hit) return { land: level, depth: hit.depth };
      return { land: level + (land - level) * smooth(river.bank), depth: 0 };
    }
  }
  return { land, depth: hit ? clamp(hit.depth, 0, 1) : 0 };
}

/**
 * Land relief 0…1 at a world point: mostly how high the real ground stands,
 * with the block activity as local variation. Nature reads this to turn high
 * ground into forest and the peaks polar.
 */
export function reliefAt(x: number, z: number) {
  const fx = (x + WORLD_UNITS / 2) / WORLD_CELL - 0.5;
  const fz = z / WORLD_CELL - 0.5;
  const micro = bilinear(fx, fz, activityOfCell);
  const high = clamp(shapedRelief(x, z).land / (HIGH_GROUND_M * RELIEF_PER_METRE), 0, 1);
  return clamp(high * 0.85 + micro * 0.15, 0, 1);
}

/**
 * The land itself, without the inscribed landforms on top: Slovenia's real
 * relief carrying the block-shaped rises. The displaced terrain mesh draws
 * this, so the ground never bulges up through an inscribed hill.
 */
export function baseGroundY(x: number, z: number) {
  const fx = (x + WORLD_UNITS / 2) / WORLD_CELL - 0.5;
  const fz = z / WORLD_CELL - 0.5;
  const macro = bilinear(fx / MACRO, fz / MACRO, macroActivity);
  const micro = bilinear(fx, fz, activityOfCell);
  const blocks = macro * MACRO_AMP + micro * MICRO_AMP;
  // The bed dips under each water line and the shore eases down to it.
  const { land, depth } = shapedRelief(x, z);
  // Block rises fade out within the first shallows, so open water is never
  // broken by a busy block standing up through it.
  const dry = depth > 0 ? Math.max(0, 1 - depth * 8) : 1;
  return land + blocks * dry - depth * SEA_DROP;
}

/**
 * The surface height at a world point, in world units. Everything that stands
 * on the ground reads this — avatars, rides, props, the camera — including the
 * inscribed hills and mountains, which are walkable ground like any other.
 */
export function groundY(x: number, z: number) {
  const base = baseGroundY(x, z);
  const landform = terrainModelTop(x, z, baseGroundY);
  return landform > base ? landform : base;
}

/**
 * The liquid plane at a point. The Adriatic lies at sea level; every lake
 * stands at the height of the real ground under it, and a river at the level
 * of its channel. Kept just above the bed's
 * rim: low enough to sit inside the terrain cut, with enough separation to
 * avoid flicker and remain visibly liquid.
 */
export function waterSurfaceY(x?: number, z?: number) {
  const lift = STRIDE * 0.045;
  if (x === undefined || z === undefined) return lift;
  const shelf = seaShelfAt(x, z, 1.3);
  if (shelf && shelf.ratio < 1) return lakeLevel(shelf.sea) + lift;
  // A river stands at its own level, falling along its course.
  if (seaDepthAt(x, z)?.sea === RIVERS) {
    const river = riverChannelAt(x, z);
    if (river) return river.metres * RELIEF_PER_METRE + lift;
  }
  return (shelf ? lakeLevel(shelf.sea) : 0) + lift;
}

/** Uphill steepness 0…1 at a point, for shading and footing feedback. */
export function slopeAt(x: number, z: number) {
  const step = WORLD_CELL * 0.5;
  const dx = groundY(x + step, z) - groundY(x - step, z);
  const dz = groundY(x, z + step) - groundY(x, z - step);
  return clamp(Math.hypot(dx, dz) / (step * 2) / 1.2, 0, 1);
}

let inFlight = false;
let lastRequest = "";

async function drainTerrainQueue() {
  if (inFlight || pending.length === 0) return;
  const batch = pending.splice(0, 900);
  for (const height of batch) {
    pendingSet.delete(height);
    fetching.add(height);
  }

  inFlight = true;
  try {
    const rows = await fetchBlockStatsMany(batch);
    for (const height of batch) settled.add(height);
    for (const [height, stats] of rows) {
      const activity = clamp(Math.log1p(stats.txCount) / Math.log1p(BUSY_TX), 0, 1);
      real.set(height, activity);
    }
    if (rows.size > 0) bump();
  } catch {
    // Failed rows remain unsettled, so entering this region again can retry them.
  } finally {
    for (const height of batch) fetching.delete(height);
    inFlight = false;
    if (pending.length > 0) void drainTerrainQueue();
  }
}

/**
 * Stream the real block rows that shape the land around a point. Called as the
 * player moves. The complete visible window is queued nearest-first and drained
 * in bounded batches, so movement cannot drop a request while another is in
 * flight and every visible BITMAP eventually receives its real chain relief.
 */
export async function requestTerrainAround(x: number, z: number, cells = 96) {
  const col0 = Math.round((x + WORLD_UNITS / 2) / WORLD_CELL);
  const row0 = Math.round(z / WORLD_CELL);
  const key = `${Math.floor(col0 / 8)}:${Math.floor(row0 / 8)}`;
  if (key === lastRequest) return;

  const wanted: Array<{ height: number; distance: number }> = [];
  const wantedSet = new Set<number>();
  const push = (col: number, row: number) => {
    if (col < 0 || row < 0 || col >= WORLD_GRID || row >= WORLD_GRID) return;
    const height = row * WORLD_GRID + col;
    if (
      height > BLOCK_STATS_MAX_HEIGHT ||
      settled.has(height) ||
      fetching.has(height) ||
      wantedSet.has(height)
    ) return;
    wantedSet.add(height);
    wanted.push({ height, distance: Math.hypot(col - col0, row - row0) });
  };

  // Broad lattice first: it carries the shape of the whole region.
  const mi = Math.round(col0 / MACRO);
  const mj = Math.round(row0 / MACRO);
  for (let j = -6; j <= 6; j++) {
    for (let i = -6; i <= 6; i++) push((mi + i) * MACRO, (mj + j) * MACRO);
  }
  // Then every visible BITMAP. Real terrain no longer skips alternating cells.
  const half = Math.floor(cells / 2);
  for (let j = -half; j <= half; j += 1) {
    for (let i = -half; i <= half; i += 1) push(col0 + i, row0 + j);
  }

  lastRequest = key;
  wanted.sort((a, b) => a.distance - b.distance);

  // Replace stale queued work with the latest visible window. The active batch
  // is allowed to finish; everything else now follows the player.
  pending = [];
  pendingSet.clear();
  for (const item of wanted) {
    if (settled.has(item.height) || fetching.has(item.height) || pendingSet.has(item.height)) continue;
    pending.push(item.height);
    pendingSet.add(item.height);
  }
  await drainTerrainQueue();
}


/**
 * Re-render on every change to the land shape — a streamed block row or an
 * inscribed landform registering its slopes. Scenery that reads `groundY` while
 * it renders uses this, so trees, flowers, shrooms and props climb onto a hill
 * the moment that hill becomes ground instead of staying on the old flat plain.
 */
export function useTerrainVersion() {
  return useSyncExternalStore(subscribeTerrain, terrainVersion, terrainVersion);
}
