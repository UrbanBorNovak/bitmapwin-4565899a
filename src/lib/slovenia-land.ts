/**
 * SLOVENIA LAND — what the ground looks like at a world point.
 *
 * One reading for the walked land and the map: farmed green lowlands, golden
 * Pannonian fields in the east, dark forest on the hills, alpine pasture, bare
 * limestone and snow on the high Alps, pale dry Karst towards the sea, the
 * real rivers painted through it, and turquoise water in the lakes and the sea. Heights are the measured ones; the bands are
 * how the country looks at those heights.
 */
import { elevationMetres, worldToLonLat } from "./slovenia-relief";
import { riverAt } from "./slovenia-rivers";
import { seaDepthAt } from "./world-sea";

export type Rgb = [number, number, number];

const LOWLAND: Rgb = [0.4, 0.6, 0.3];
const FIELDS: Rgb = [0.62, 0.62, 0.32];
const FOREST: Rgb = [0.19, 0.36, 0.21];
const PASTURE: Rgb = [0.48, 0.57, 0.36];
const ROCK: Rgb = [0.66, 0.69, 0.7];
const SNOW: Rgb = [0.95, 0.96, 0.98];
const KARST: Rgb = [0.62, 0.63, 0.5];
const RIVER: Rgb = [0.2, 0.55, 0.68];
const SHALLOWS: Rgb = [0.36, 0.74, 0.74];
const DEEP: Rgb = [0.13, 0.42, 0.56];

/** Metres where the forest gives way to pasture, rock and lasting snow. */
export const TREE_LINE_M = 1600;
export const SNOW_LINE_M = 2350;

const step = (value: number, from: number, to: number) => {
  const t = value <= from ? 0 : value >= to ? 1 : (value - from) / (to - from);
  return t * t * (3 - 2 * t);
};

function mix(out: Rgb, to: Rgb, amount: number) {
  out[0] += (to[0] - out[0]) * amount;
  out[1] += (to[1] - out[1]) * amount;
  out[2] += (to[2] - out[2]) * amount;
}

/** How strongly a point belongs to the dry Karst and coast in the south-west. */
export function karstAt(lon: number, lat: number, metres: number) {
  return step(14.45 - lon, 0, 0.35) * step(45.98 - lat, 0, 0.2) * (1 - step(metres, 500, 900));
}

/** Ground colour at a world point, written into `out` as 0…1 red, green, blue. */
export function landTint(x: number, z: number, out: Rgb): Rgb {
  // Lakes and the sea: turquoise in the shallows, colder further out.
  const water = seaDepthAt(x, z);
  if (water) {
    out[0] = SHALLOWS[0];
    out[1] = SHALLOWS[1];
    out[2] = SHALLOWS[2];
    mix(out, DEEP, Math.min(1, water.depth * 1.6));
    return out;
  }
  const metres = elevationMetres(x, z);
  const { lon, lat } = worldToLonLat(x, z);
  out[0] = LOWLAND[0];
  out[1] = LOWLAND[1];
  out[2] = LOWLAND[2];
  // The Pannonian plain is open farmland.
  mix(out, FIELDS, step(lon, 15.5, 16.2) * (1 - step(metres, 240, 380)) * 0.7);
  mix(out, FOREST, step(metres, 330, 560));
  mix(out, KARST, karstAt(lon, lat, metres) * 0.55);
  mix(out, PASTURE, step(metres, TREE_LINE_M - 150, TREE_LINE_M + 150));
  mix(out, ROCK, step(metres, TREE_LINE_M + 150, 2100));
  mix(out, SNOW, step(metres, SNOW_LINE_M - 150, SNOW_LINE_M + 250));
  const river = riverAt(x, z);
  if (river > 0) mix(out, RIVER, Math.min(1, river * 1.2));
  return out;
}
