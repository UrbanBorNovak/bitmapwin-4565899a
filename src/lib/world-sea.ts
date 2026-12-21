/**
 * WATERS — Slovenia's real lakes and the sea its boats belong on.
 *
 * The inland water is the real thing: Bled, Bohinj, Cerknica and Ptuj lakes,
 * plus the Wörthersee across the Austrian border, each at its real place and
 * real size. A lake is an ellipse pushed in and out by a couple of sine terms
 * so its shore is not a ruler line. The Adriatic is read from the measured
 * coastline; `OPEN_WATERS` marks the stretches of it where ships and sea
 * animals keep to.
 *
 * Boats sail on water and nowhere else; wheels and boots stop at the deep edge.
 */

import { WORLD_UNITS } from "./player-state";
import { SLOVENIA_FRAME, adriaticDepth, lonLatToWorld } from "./slovenia-relief";
import { riverChannelAt } from "./slovenia-rivers";

export type SeaMass = {
  id: number;
  name: string;
  /** centre in world units */
  x: number;
  z: number;
  /** half-width and half-depth in world units */
  rx: number;
  rz: number;
  /** outline wobble phase and amounts */
  phase: number;
  wob3: number;
  wob5: number;
  /** A real island standing in the lake: dry, walkable ground. */
  isle?: { x: number; z: number; r: number };
};

/** World units per real kilometre (the world square is one real square of ground). */
export const UNITS_PER_KM =
  WORLD_UNITS /
  ((SLOVENIA_FRAME.lonEast - SLOVENIA_FRAME.lonWest) *
    111.32 *
    Math.cos((((SLOVENIA_FRAME.latNorth + SLOVENIA_FRAME.latSouth) / 2) * Math.PI) / 180));

/** name, longitude, latitude, east-west length km, north-south width km */
const REAL_LAKES: readonly (readonly [string, number, number, number, number])[] = [
  ["Lake Bled", 14.094, 46.3644, 2.1, 1.4],
  ["Lake Bohinj", 13.858, 46.2836, 4.2, 1.1],
  ["Lake Cerknica", 14.39, 45.752, 6, 3],
  ["Lake Ptuj", 15.905, 46.395, 5.4, 1.3],
  ["Wörthersee", 14.15, 46.625, 15, 1.6],
];

function mass(id: number, name: string, lon: number, lat: number, longKm: number, wideKm: number, wobble: number): SeaMass {
  const { x, z } = lonLatToWorld(lon, lat);
  return {
    id,
    name,
    x,
    z,
    rx: (longKm / 2) * UNITS_PER_KM,
    rz: (wideKm / 2) * UNITS_PER_KM,
    phase: id * 1.7,
    wob3: 0.06 * wobble,
    wob5: 0.04 * wobble,
  };
}

function buildLakes(): SeaMass[] {
  const lakes = REAL_LAKES.map(([name, lon, lat, long, wide], id) => mass(id, name, lon, lat, long, wide, 1));
  // Bled Island, drawn a little larger than life so it can be walked on.
  const bled = lakes[0]!;
  const island = lonLatToWorld(14.0903, 46.3622);
  bled.isle = { x: island.x, z: island.z, r: 0.2 * UNITS_PER_KM };
  return lakes;
}

/** The drawn inland water: Slovenia's real lakes. */
export const SEAS: SeaMass[] = buildLakes();

/**
 * Stretches of the real Adriatic that lie wholly in open water — the Gulf of
 * Trieste off Piran and Koper, and the Kvarner bay off Rijeka. Ships, whales
 * and dolphins keep inside them. They are not drawn and never decide what is
 * sea; the measured coastline does.
 */
export const OPEN_WATERS: SeaMass[] = [
  mass(100, "Gulf of Trieste", 13.58, 45.64, 16, 9, 0),
  mass(101, "Kvarner", 14.4, 45.25, 12, 7, 0),
];

/** How far a point is from a lake's island, in island radii; Infinity when the lake has none. */
function isleSpread(sea: SeaMass, x: number, z: number) {
  return sea.isle ? Math.hypot(x - sea.isle.x, z - sea.isle.z) / sea.isle.r : Infinity;
}

/** Height 0…1 of the island under a point: 1 on its crown, 0 at and beyond its shore. */
export function isleRise(sea: SeaMass, x: number, z: number) {
  const spread = isleSpread(sea, x, z);
  if (spread >= 1) return 0;
  const t = 1 - spread;
  return t * t * (3 - 2 * t);
}

/** The wobbled radius of one sea at a bearing, in normalised units. */
export function seaRadiusAt(sea: SeaMass, angle: number) {
  return (
    1 +
    sea.wob3 * Math.sin(angle * 3 + sea.phase) +
    sea.wob5 * Math.sin(angle * 5 - sea.phase * 1.7)
  );
}

/**
 * The real Adriatic along the south-west of the map. It is not one of the
 * drawn inland seas, so it never appears in `SEAS`; it only answers "is this
 * water, and how deep".
 */
export const ADRIATIC: SeaMass = {
  id: -1,
  name: "Adriatic",
  x: -WORLD_UNITS / 2,
  z: WORLD_UNITS,
  rx: WORLD_UNITS,
  rz: WORLD_UNITS,
  phase: 0,
  wob3: 0,
  wob5: 0,
};

/**
 * The real rivers. Like the Adriatic this is not a drawn lake: it only answers
 * "is this water, and how deep" along the river channels.
 */
export const RIVERS: SeaMass = { ...ADRIATIC, id: -2, name: "River" };

/**
 * The lake a point belongs to or stands beside. `ratio` is below 1 in
 * the water, exactly 1 on the shoreline and grows across the banks; null once
 * the point is further out than `reach`.
 */
export function seaShelfAt(x: number, z: number, reach: number): { sea: SeaMass; ratio: number } | null {
  let best: { sea: SeaMass; ratio: number } | null = null;
  const far = reach * 1.3;
  for (const sea of SEAS) {
    const dx = (x - sea.x) / sea.rx;
    const dz = (z - sea.z) / sea.rz;
    const spread = Math.hypot(dx, dz);
    if (spread > far) continue;
    const ratio = spread / seaRadiusAt(sea, Math.atan2(dz, dx));
    // In the water the first sea wins, exactly as `seaDepthAt` decides it.
    if (ratio < 1) return { sea, ratio };
    if (ratio < reach && (!best || ratio < best.ratio)) best = { sea, ratio };
  }
  return best;
}

/**
 * How deep the water is under a point: 0 at the shoreline, 1 at the middle of
 * the sea, and null on dry land.
 */
export function seaDepthAt(x: number, z: number): { sea: SeaMass; depth: number } | null {
  for (const sea of SEAS) {
    const dx = (x - sea.x) / sea.rx;
    const dz = (z - sea.z) / sea.rz;
    const spread = Math.hypot(dx, dz);
    if (spread > 1.3) continue;
    const edge = seaRadiusAt(sea, Math.atan2(dz, dx));
    const ratio = spread / edge;
    if (ratio < 1) {
      const isle = isleSpread(sea, x, z);
      if (isle < 1) return null;
      // The lake bed shelves up to the island's shore.
      return { sea, depth: (1 - ratio) * Math.min(1, (isle - 1) / 0.6) };
    }
  }
  const open = adriaticDepth(x, z);
  if (open > 0) return { sea: ADRIATIC, depth: open };
  const river = riverChannelAt(x, z);
  if (river && river.depth > 0) return { sea: RIVERS, depth: river.depth };
  return null;
}

/** In the water of a river, not a lake or the sea. */
export function isRiver(x: number, z: number) {
  return seaDepthAt(x, z)?.sea === RIVERS;
}

/** Any water at all — this is where a boat may sail. */
export function isSea(x: number, z: number) {
  return seaDepthAt(x, z) !== null;
}

/** Past the wadeable shelf: no boots and no wheels beyond here. */
export function isDeepSea(x: number, z: number) {
  const hit = seaDepthAt(x, z);
  return hit !== null && hit.depth > 0.1;
}

/** Find the nearest dry point around a water-blocked spot. */
export function dryLandNear(x: number, z: number, radius: number, salt = 0) {
  if (!isSea(x, z)) return { x, z };
  const turns = 32;
  for (let i = 0; i < turns; i++) {
    const t = i / Math.max(1, turns - 1);
    const angle = salt * 1.618 + i * 2.399963;
    const distance = radius * (0.08 + t * 1.15);
    const px = x + Math.cos(angle) * distance;
    const pz = z + Math.sin(angle) * distance;
    if (!isSea(px, pz)) return { x: px, z: pz };
  }
  return null;
}

/** The closest sea and how far its water is, for pointing a sailor at it. */
export function nearestSea(x: number, z: number) {
  let best: SeaMass = SEAS[0]!;
  let bestDistance = Infinity;
  for (const sea of [...SEAS, ...OPEN_WATERS]) {
    const distance = Math.hypot(x - sea.x, z - sea.z) - Math.max(sea.rx, sea.rz);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = sea;
    }
  }
  return { sea: best, distance: Math.max(0, bestDistance) };
}

/** Outline of one sea as world-space XZ points, for drawing the surface. */
export function seaOutline(sea: SeaMass, segments = 72) {
  const points: Array<[number, number]> = [];
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const radius = seaRadiusAt(sea, angle);
    points.push([sea.x + Math.cos(angle) * sea.rx * radius, sea.z + Math.sin(angle) * sea.rz * radius]);
  }
  return points;
}
