/**
 * SLOVENIA RELIEF — the real shape of the country under the Oasis.
 *
 * The square world is laid over a square of real ground centred on Slovenia
 * (north at z = 0, west at the low-x edge), neighbours included at their real
 * heights. Everything here is a pure read of the baked elevation grid, so every
 * visitor stands on the same mountains without a byte of network traffic.
 */
import { WORLD_UNITS } from "./player-state";
import {
  SLOVENIA_RELIEF_B64,
  SLOVENIA_RELIEF_MAX_M,
  SLOVENIA_RELIEF_SIZE,
} from "./slovenia-relief-data";

const N = SLOVENIA_RELIEF_SIZE;

/** Real-world frame the world square covers. */
export const SLOVENIA_FRAME = {
  lonWest: 13.27,
  lonEast: 16.71,
  latNorth: 47.32868007778026,
  latSouth: 44.94552745141761,
} as const;

/** Highest elevation the grid can hold, in metres. */
export const RELIEF_MAX_M = SLOVENIA_RELIEF_MAX_M;

let metres: Float32Array | null = null;
let water: Uint8Array | null = null;

function load() {
  const raw = atob(SLOVENIA_RELIEF_B64);
  const m = new Float32Array(N * N);
  const w = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const byte = raw.charCodeAt(i);
    if (byte === 0) w[i] = 1;
    else m[i] = (byte / 255) ** 2 * SLOVENIA_RELIEF_MAX_M;
  }
  metres = m;
  water = w;
}

const clampIndex = (i: number) => (i < 0 ? 0 : i > N - 1 ? N - 1 : i);

function metreAt(i: number, j: number) {
  return metres![clampIndex(j) * N + clampIndex(i)]!;
}

function waterAt(i: number, j: number) {
  return water![clampIndex(j) * N + clampIndex(i)]!;
}

/** Catmull-Rom through four evenly spaced samples. */
function cubic(a: number, b: number, c: number, d: number, t: number) {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

const mercatorY = (lat: number) => {
  const r = (lat * Math.PI) / 180;
  return Math.log(Math.tan(r) + 1 / Math.cos(r));
};
const Y_NORTH = mercatorY(SLOVENIA_FRAME.latNorth);
const Y_SOUTH = mercatorY(SLOVENIA_FRAME.latSouth);

/** World point of a real place. */
export function lonLatToWorld(lon: number, lat: number) {
  const u = (lon - SLOVENIA_FRAME.lonWest) / (SLOVENIA_FRAME.lonEast - SLOVENIA_FRAME.lonWest);
  const v = (Y_NORTH - mercatorY(lat)) / (Y_NORTH - Y_SOUTH);
  return { x: (u - 0.5) * WORLD_UNITS, z: v * WORLD_UNITS };
}

/** Real place under a world point. */
export function worldToLonLat(x: number, z: number) {
  const u = x / WORLD_UNITS + 0.5;
  const v = z / WORLD_UNITS;
  const y = Y_NORTH - v * (Y_NORTH - Y_SOUTH);
  return {
    lon: SLOVENIA_FRAME.lonWest + u * (SLOVENIA_FRAME.lonEast - SLOVENIA_FRAME.lonWest),
    lat: ((2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180) / Math.PI,
  };
}

/** Real elevation under a world point, in metres above the sea (never below 0). */
export function elevationMetres(x: number, z: number) {
  if (!metres) load();
  const fx = (x / WORLD_UNITS + 0.5) * N - 0.5;
  const fz = (z / WORLD_UNITS) * N - 0.5;
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const tx = fx - i;
  const tz = fz - j;
  const row = (jj: number) =>
    cubic(metreAt(i - 1, jj), metreAt(i, jj), metreAt(i + 1, jj), metreAt(i + 2, jj), tx);
  const value = cubic(row(j - 1), row(j), row(j + 1), row(j + 2), tz);
  return value < 0 ? 0 : value > SLOVENIA_RELIEF_MAX_M ? SLOVENIA_RELIEF_MAX_M : value;
}

/**
 * How far into the real Adriatic a world point lies: 0 on land and at the
 * shoreline, rising to 1 in open water.
 */
export function adriaticDepth(x: number, z: number) {
  if (!water) load();
  const fx = (x / WORLD_UNITS + 0.5) * N - 0.5;
  const fz = (z / WORLD_UNITS) * N - 0.5;
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const a = waterAt(i, j);
  const b = waterAt(i + 1, j);
  const c = waterAt(i, j + 1);
  const d = waterAt(i + 1, j + 1);
  if (a + b + c + d === 0) return 0;
  const tx = fx - i;
  const tz = fz - j;
  const wet = (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
  return wet <= 0.5 ? 0 : (wet - 0.5) * 2;
}

/**
 * Grid squares that hold open sea, as [x0, z0, x1, z1] world rectangles, grown
 * by one sample so the sheet drawn from them reaches under the beach.
 */
export function adriaticCells() {
  if (!water) load();
  const size = WORLD_UNITS / N;
  const cells: Array<[number, number, number, number]> = [];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      let wet = false;
      for (let dj = -1; dj <= 1 && !wet; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (waterAt(i + di, j + dj)) {
            wet = true;
            break;
          }
        }
      }
      if (!wet) continue;
      const x0 = i * size - WORLD_UNITS / 2;
      const z0 = j * size;
      cells.push([x0, z0, x0 + size, z0 + size]);
    }
  }
  return cells;
}
