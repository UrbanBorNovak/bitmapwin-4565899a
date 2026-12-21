/**
 * SLOVENIA OUTLINE — the country's real border as a small polygon.
 *
 * Longitude/latitude pairs simplified from Natural Earth 1:10m (public domain).
 * Used for display shapes only; the Oasis ground itself reads slovenia-relief.
 */
export const SLOVENIA_BORDER: readonly (readonly [number, number])[] = [
  [13.643, 45.459], [13.59, 45.489], [13.596, 45.518], [13.569, 45.539], [13.753, 45.553], [13.712, 45.593], [13.848, 45.585], [13.895, 45.632],
  [13.858, 45.649], [13.779, 45.743], [13.581, 45.809], [13.569, 45.865], [13.623, 45.966], [13.606, 45.985], [13.509, 45.967], [13.462, 46.006],
  [13.505, 46.066], [13.616, 46.125], [13.645, 46.162], [13.637, 46.18], [13.559, 46.184], [13.468, 46.223], [13.423, 46.229], [13.437, 46.211],
  [13.41, 46.208], [13.365, 46.29], [13.434, 46.354], [13.53, 46.388], [13.6, 46.443], [13.677, 46.452], [13.701, 46.52], [14.05, 46.484],
  [14.15, 46.44], [14.406, 46.439], [14.451, 46.414], [14.502, 46.418], [14.54, 46.379], [14.59, 46.434], [14.68, 46.459], [14.71, 46.493],
  [14.789, 46.507], [14.85, 46.601], [14.934, 46.621], [14.967, 46.6], [15.004, 46.637], [15.062, 46.65], [15.388, 46.646], [15.463, 46.615],
  [15.511, 46.628], [15.546, 46.672], [15.627, 46.681], [15.636, 46.718], [15.729, 46.703], [15.851, 46.724], [16.017, 46.671], [15.971, 46.743],
  [15.972, 46.821], [16.094, 46.863], [16.272, 46.864], [16.325, 46.839], [16.298, 46.776], [16.371, 46.695], [16.405, 46.687], [16.411, 46.668],
  [16.368, 46.643], [16.376, 46.629], [16.501, 46.545], [16.515, 46.502], [16.344, 46.547], [16.235, 46.493], [16.251, 46.405], [16.276, 46.373],
  [16.192, 46.37], [16.144, 46.395], [16.106, 46.374], [16.058, 46.378], [16.06, 46.332], [16.019, 46.299], [15.818, 46.256], [15.75, 46.211],
  [15.661, 46.215], [15.623, 46.192], [15.59, 46.114], [15.698, 46.036], [15.674, 45.993], [15.659, 45.889], [15.676, 45.842], [15.626, 45.82],
  [15.451, 45.815], [15.429, 45.775], [15.255, 45.723], [15.251, 45.708], [15.283, 45.68], [15.331, 45.685], [15.374, 45.64], [15.297, 45.626],
  [15.269, 45.602], [15.297, 45.523], [15.361, 45.482], [15.325, 45.453], [15.139, 45.43], [15.056, 45.48], [14.923, 45.515], [14.904, 45.514],
  [14.882, 45.47], [14.797, 45.465], [14.781, 45.493], [14.668, 45.534], [14.67, 45.565], [14.603, 45.604], [14.581, 45.668], [14.499, 45.596],
  [14.469, 45.526], [14.373, 45.478], [14.219, 45.497], [14.093, 45.474], [13.972, 45.514], [13.961, 45.493], [13.983, 45.475], [13.889, 45.424],
  [13.759, 45.463],
];

const lons = SLOVENIA_BORDER.map((p) => p[0]);
const lats = SLOVENIA_BORDER.map((p) => p[1]);
const LON_MID = (Math.min(...lons) + Math.max(...lons)) / 2;
const LAT_MID = (Math.min(...lats) + Math.max(...lats)) / 2;
const SHRINK = Math.cos((LAT_MID * Math.PI) / 180);
const WIDTH = (Math.max(...lons) - Math.min(...lons)) * SHRINK;

/** The border centred on its own middle and scaled to a width of 1: x runs east, z runs south. */
export const SLOVENIA_OUTLINE: readonly (readonly [number, number])[] = SLOVENIA_BORDER.map(
  ([lon, lat]) => [((lon - LON_MID) * SHRINK) / WIDTH, -(lat - LAT_MID) / WIDTH] as const,
);

/** A real place in the width-1 outline frame. */
export const outlinePoint = (lon: number, lat: number) => [((lon - LON_MID) * SHRINK) / WIDTH, -(lat - LAT_MID) / WIDTH] as const;

/** The real place under a point of the width-1 outline frame. */
export const outlineLonLat = (x: number, z: number) => [LON_MID + (x * WIDTH) / SHRINK, LAT_MID - z * WIDTH] as const;

/** North-south extent of the outline when its width is 1. */
export const SLOVENIA_DEPTH = (Math.max(...lats) - Math.min(...lats)) / WIDTH;

/** Whether a point of the width-1 outline frame lies inside the country. */
export function insideSlovenia(x: number, z: number) {
  let inside = false;
  const n = SLOVENIA_OUTLINE.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const a = SLOVENIA_OUTLINE[i], b = SLOVENIA_OUTLINE[j];
    if (!a || !b) continue;
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
