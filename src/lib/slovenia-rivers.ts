/**
 * SLOVENIA RIVERS — the real rivers laid over the Oasis.
 *
 * The courses are turned into world points once, and stamped into a small
 * grid so the ground colour and the map can ask "how much river is here"
 * without measuring every line.
 *
 * Each river is also real water: a channel cut along its course, with a
 * water level that only ever falls downstream. `riverChannelAt` answers how
 * deep the channel is and where its water stands, and `riverSheets` lays the
 * water surface along the same stations, so the bed, the swimming and the
 * drawn water can never disagree.
 */
import { WORLD_UNITS } from "./player-state";
import { elevationMetres, lonLatToWorld } from "./slovenia-relief";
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

/** Longest stretch between two stations of a channel, in world units. */
const STATION_STEP = 0.6;
/** The banks ease back to the natural land this many half-widths from mid-stream. */
const BANK_REACH = 2;
/** Depth in mid-stream on the lakes' 0…1 scale: deep enough to swim, shallower than a lake. */
export const RIVER_DEPTH = 0.45;

type Station = { x: number; z: number; metres: number };
export type RiverReach = { name: string; half: number; stations: readonly Station[] };

let reaches: RiverReach[] | null = null;

/**
 * Every river as closely spaced stations with a water level in metres. The
 * level is the lowest ground across the channel, and never rises downstream.
 */
export function riverReaches(): readonly RiverReach[] {
  if (reaches) return reaches;
  reaches = riverCourses().map((river) => {
    const half = REACH[river.width];
    const stations: Station[] = [];
    for (let n = 1; n < river.points.length; n++) {
      const a = river.points[n - 1]!;
      const b = river.points[n]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length === 0) continue;
      const nx = -(b[1] - a[1]) / length;
      const nz = (b[0] - a[0]) / length;
      const steps = Math.max(1, Math.ceil(length / STATION_STEP));
      for (let s = n === 1 ? 0 : 1; s <= steps; s++) {
        const x = a[0] + ((b[0] - a[0]) * s) / steps;
        const z = a[1] + ((b[1] - a[1]) * s) / steps;
        const side = half * 0.6;
        const metres = Math.min(
          elevationMetres(x, z),
          elevationMetres(x + nx * side, z + nz * side),
          elevationMetres(x - nx * side, z - nz * side),
        );
        stations.push({ x, z, metres: Math.max(0, metres) });
      }
    }
    // Water runs from the higher end to the lower one and never climbs.
    const last = stations.length - 1;
    if (last > 0 && stations[0]!.metres >= stations[last]!.metres) {
      for (let i = 1; i <= last; i++) stations[i]!.metres = Math.min(stations[i]!.metres, stations[i - 1]!.metres);
    } else {
      for (let i = last - 1; i >= 0; i--) stations[i]!.metres = Math.min(stations[i]!.metres, stations[i + 1]!.metres);
    }
    return { name: river.name, half, stations };
  });
  return reaches;
}

const BUCKET = 2;
const BUCKETS = Math.ceil(WORLD_UNITS / BUCKET);

type ChannelIndex = { start: Uint32Array; list: Uint32Array; seg: Float32Array };
let channels: ChannelIndex | null = null;

/** Stretches between stations, bucketed so a point only measures the few near it. */
function channelIndex(): ChannelIndex {
  if (channels) return channels;
  const flat: number[] = [];
  for (const reach of riverReaches()) {
    for (let i = 1; i < reach.stations.length; i++) {
      const a = reach.stations[i - 1]!;
      const b = reach.stations[i]!;
      flat.push(a.x, a.z, b.x, b.z, a.metres, b.metres, reach.half);
    }
  }
  const seg = new Float32Array(flat);
  const count = seg.length / 7;
  const cellsOf = (n: number, visit: (cell: number) => void) => {
    const pad = seg[n * 7 + 6]! * BANK_REACH;
    const x0 = Math.min(seg[n * 7]!, seg[n * 7 + 2]!) - pad + WORLD_UNITS / 2;
    const x1 = Math.max(seg[n * 7]!, seg[n * 7 + 2]!) + pad + WORLD_UNITS / 2;
    const z0 = Math.min(seg[n * 7 + 1]!, seg[n * 7 + 3]!) - pad;
    const z1 = Math.max(seg[n * 7 + 1]!, seg[n * 7 + 3]!) + pad;
    for (let j = Math.max(0, Math.floor(z0 / BUCKET)); j <= Math.min(BUCKETS - 1, Math.floor(z1 / BUCKET)); j++) {
      for (let i = Math.max(0, Math.floor(x0 / BUCKET)); i <= Math.min(BUCKETS - 1, Math.floor(x1 / BUCKET)); i++) {
        visit(j * BUCKETS + i);
      }
    }
  };
  const start = new Uint32Array(BUCKETS * BUCKETS + 1);
  for (let n = 0; n < count; n++) cellsOf(n, (cell) => start[cell + 1]!++);
  for (let c = 0; c < BUCKETS * BUCKETS; c++) start[c + 1]! += start[c]!;
  const list = new Uint32Array(start[BUCKETS * BUCKETS]!);
  const fill = start.slice(0, BUCKETS * BUCKETS);
  for (let n = 0; n < count; n++) cellsOf(n, (cell) => (list[fill[cell]!++] = n));
  channels = { start, list, seg };
  return channels;
}

/** `depth` is above 0 only in the water; `bank` runs 0 at the waterline to 1 where the natural land resumes. */
export type RiverHit = { depth: number; bank: number; metres: number };
const answer: RiverHit = { depth: 0, bank: 0, metres: 0 };
let askedX = NaN;
let askedZ = NaN;
let answered: RiverHit | null = null;

/**
 * The river channel at a world point, or null away from every river. The
 * returned object is reused by the next call: read it, do not keep it.
 */
export function riverChannelAt(x: number, z: number): RiverHit | null {
  if (x === askedX && z === askedZ) return answered;
  askedX = x;
  askedZ = z;
  answered = null;
  const i = Math.floor((x + WORLD_UNITS / 2) / BUCKET);
  const j = Math.floor(z / BUCKET);
  if (i < 0 || j < 0 || i >= BUCKETS || j >= BUCKETS) return null;
  const { start, list, seg } = channelIndex();
  const cell = j * BUCKETS + i;
  let best = BANK_REACH;
  let metres = 0;
  for (let k = start[cell]!; k < start[cell + 1]!; k++) {
    const o = list[k]! * 7;
    const ax = seg[o]!;
    const az = seg[o + 1]!;
    const dx = seg[o + 2]! - ax;
    const dz = seg[o + 3]! - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const ratio = Math.hypot(x - ax - dx * t, z - az - dz * t) / seg[o + 6]!;
    if (ratio < best) {
      best = ratio;
      metres = seg[o + 4]! + (seg[o + 5]! - seg[o + 4]!) * t;
    }
  }
  if (best >= BANK_REACH) return null;
  answer.depth = best < 1 ? Math.min(RIVER_DEPTH, (1 - best) * 1.5) : 0;
  answer.bank = best < 1 ? 0 : (best - 1) / (BANK_REACH - 1);
  answer.metres = metres;
  answered = answer;
  return answer;
}

/**
 * The water surface as triangles (x, level in metres, z), grouped into square
 * chunks of `chunk` world units so far stretches can be skipped. `keep` drops
 * the stretches that lie in a lake or the sea.
 */
export function riverSheets(chunk: number, keep: (x: number, z: number) => boolean) {
  const sheets = new Map<string, number[]>();
  for (const reach of riverReaches()) {
    const s = reach.stations;
    const edge = s.map((at, i) => {
      const from = s[Math.max(0, i - 1)]!;
      const to = s[Math.min(s.length - 1, i + 1)]!;
      const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
      const nx = (-(to.z - from.z) / length) * reach.half;
      const nz = ((to.x - from.x) / length) * reach.half;
      return [at.x + nx, at.z + nz, at.x - nx, at.z - nz] as const;
    });
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1]!;
      const b = s[i]!;
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      if (!keep(mx, mz)) continue;
      const key = `${Math.floor(mx / chunk)}:${Math.floor(mz / chunk)}`;
      let out = sheets.get(key);
      if (!out) sheets.set(key, (out = []));
      const [alx, alz, arx, arz] = edge[i - 1]!;
      const [blx, blz, brx, brz] = edge[i]!;
      out.push(
        alx, a.metres, alz, arx, a.metres, arz, blx, b.metres, blz,
        blx, b.metres, blz, arx, a.metres, arz, brx, b.metres, brz,
      );
    }
  }
  return [...sheets.values()].map((positions) => new Float32Array(positions));
}
