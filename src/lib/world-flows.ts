/**
 * FLOWS — where the world's waterfalls and lava run.
 *
 * Both sets are fixed in code, so every visitor finds the same
 * falls and the same lava lakes without a byte of network traffic. Waterfalls
 * stand where Slovenia's real ones are, facing down their slope; lava lakes
 * sit out on open land, well clear of any water.
 */
import { WORLD_UNITS } from "./player-state";
import { isSea } from "./world-sea";
import { elevationMetres, lonLatToWorld } from "./slovenia-relief";

function seed(n: number, salt: number) {
  const v = Math.sin(n * 91.7 + salt * 217.3) * 24634.6345;
  return v - Math.floor(v);
}

export type Waterfall = {
  id: number;
  /** cliff foot in world units */
  x: number;
  z: number;
  /** which way the water faces (radians about Y) */
  facing: number;
  /** cliff height and width in world units */
  height: number;
  width: number;
};

export type LavaLake = {
  id: number;
  x: number;
  z: number;
  /** lake radius in world units */
  radius: number;
  /** lakes with a fall also carry a lava spill down a rock shelf */
  fall: boolean;
  facing: number;
};

const LAVA_COUNT = 16;

/** Slovenia's best-known waterfalls: name, longitude, latitude. */
const REAL_FALLS: readonly (readonly [string, number, number])[] = [
  ["Savica", 13.8, 46.293],
  ["Peričnik", 13.887, 46.438],
  ["Boka", 13.482, 46.33],
  ["Kozjak", 13.593, 46.262],
  ["Rinka", 14.63, 46.371],
  ["Virje", 13.523, 46.345],
];

function buildFalls(): Waterfall[] {
  return REAL_FALLS.map(([, lon, lat], id) => {
    const { x, z } = lonLatToWorld(lon, lat);
    // The sheet faces down the real slope it falls from.
    const reach = 1.2;
    const dx = elevationMetres(x + reach, z) - elevationMetres(x - reach, z);
    const dz = elevationMetres(x, z + reach) - elevationMetres(x, z - reach);
    return {
      id,
      x,
      z,
      facing: Math.atan2(-dx, -dz),
      height: 0.9 + seed(id, 3) * 0.6,
      width: 0.5 + seed(id, 4) * 0.4,
    };
  });
}

function buildLava(): LavaLake[] {
  const lakes: LavaLake[] = [];
  const half = WORLD_UNITS / 2;
  for (let i = 0; i < LAVA_COUNT * 4 && lakes.length < LAVA_COUNT; i++) {
    const x = (seed(i, 11) * 2 - 1) * (half - 4);
    const z = seed(i, 12) * (WORLD_UNITS - 8) + 4;
    if (isSea(x, z)) continue;
    lakes.push({
      id: lakes.length,
      x,
      z,
      radius: 0.9 + seed(i, 13) * 1.6,
      fall: seed(i, 14) > 0.45,
      facing: seed(i, 15) * Math.PI * 2,
    });
  }
  return lakes;
}

export const WATERFALLS: Waterfall[] = buildFalls();
export const LAVA_LAKES: LavaLake[] = buildLava();

/** True inside a lava lake — hot ground, for anything that cares. */
export function lavaAt(x: number, z: number) {
  for (const lake of LAVA_LAKES) {
    if (Math.hypot(x - lake.x, z - lake.z) < lake.radius) return lake;
  }
  return null;
}
