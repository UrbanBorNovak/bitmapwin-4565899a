/**
 * SLOVENIA PLACES — the real towns, peaks and sights, and the real border,
 * laid over the Oasis at their true positions.
 *
 * Each place is a name and a longitude/latitude; where it stands in the world
 * follows from the same frame the ground uses. The kind only picks the small
 * monument drawn there. Nothing here owns or changes a BITMAP.
 */
import { lonLatToWorld } from "./slovenia-relief";
import { SLOVENIA_BORDER } from "./slovenia-outline";
import { dryLandNear } from "./world-sea";
import { WORLD_CELL } from "./player-state";

export type PlaceKind = "castle" | "church" | "tower" | "town" | "peak" | "sight" | "abroad";

export type Place = {
  id: string;
  name: string;
  kind: PlaceKind;
  blurb: string;
  lon: number;
  lat: number;
  x: number;
  z: number;
  /** Shown on the small map at every zoom, not only up close. */
  major: boolean;
};

type Raw = readonly [name: string, lon: number, lat: number, kind: PlaceKind, blurb: string, major?: boolean];

const RAW: readonly Raw[] = [
  ["Ljubljana", 14.5083, 46.0489, "castle", "The capital, under its castle hill.", true],
  ["Maribor", 15.6459, 46.5547, "town", "The second city, on the Drava.", true],
  ["Celje", 15.2714, 46.2194, "castle", "The old castle of the Counts of Celje.", true],
  ["Kranj", 14.3556, 46.2389, "town", "Gateway to the Gorenjska Alps."],
  ["Koper", 13.7301, 45.5481, "town", "The port on the Adriatic.", true],
  ["Piran", 13.5644, 45.529, "church", "The bell tower over the sea.", true],
  ["Novo Mesto", 15.1689, 45.804, "town", "On a bend of the Krka.", true],
  ["Nova Gorica", 13.6481, 45.9558, "town", "Where the Soča leaves the hills."],
  ["Murska Sobota", 16.1664, 46.6625, "town", "The heart of the Prekmurje plain.", true],
  ["Ptuj", 15.8689, 46.4211, "castle", "The oldest town, under its castle."],
  ["Postojna Cave", 14.2038, 45.7826, "sight", "The great Karst cave."],
  ["Predjama Castle", 14.1272, 45.8158, "castle", "The castle built into a cliff."],
  ["Škocjan Caves", 13.9931, 45.6647, "sight", "The underground canyon of the Reka."],
  ["Lipica", 13.8811, 45.6689, "sight", "Home of the white Lipizzan horses."],
  ["Bled Island", 14.0903, 46.3622, "church", "The church on the island in Lake Bled.", true],
  ["Bled Castle", 14.1006, 46.3698, "castle", "The castle on the cliff above the lake."],
  ["Bohinj", 13.887, 46.278, "town", "The lake village under the Julian Alps."],
  ["Triglav", 13.8367, 46.3783, "tower", "2,864 m — the highest peak, with the Aljaž Tower on top.", true],
  ["Kranjska Gora", 13.7858, 46.4847, "town", "The alpine valley under Vršič."],
  ["Bovec", 13.5522, 46.338, "town", "The upper Soča valley."],
  ["Kobarid", 13.5786, 46.2472, "town", "On the emerald Soča."],
  ["Idrija", 14.0278, 46.0028, "town", "The old mercury-mining town."],
  ["Škofja Loka", 14.3058, 46.1653, "castle", "A medieval town under its castle."],
  ["Kamnik", 14.6117, 46.2258, "town", "At the foot of the Kamnik Alps."],
  ["Velenje", 15.1103, 46.3592, "town", "The Šalek valley."],
  ["Slovenj Gradec", 15.0806, 46.5103, "town", "The Koroška valley town."],
  ["Krško", 15.4914, 45.9592, "town", "On the lower Sava."],
  ["Brežice", 15.5922, 45.9044, "castle", "Where the Krka meets the Sava."],
  ["Kočevje", 14.8633, 45.6431, "town", "In the great southern forests."],
  ["Lendava", 16.4531, 46.5647, "town", "The far east, among the vineyards."],
  ["Grintovec", 14.5356, 46.3578, "peak", "2,558 m — the top of the Kamnik-Savinja Alps."],
  ["Mangart", 13.6544, 46.4406, "peak", "2,679 m — on the Italian border."],
  ["Krn", 13.6586, 46.2658, "peak", "2,244 m — above the Soča."],
  ["Stol", 14.1736, 46.4336, "peak", "2,236 m — the top of the Karavanke."],
  ["Snežnik", 14.4478, 45.5881, "peak", "1,796 m — the highest peak outside the Alps."],
  ["Trieste", 13.7768, 45.6495, "abroad", "Italy.", true],
  ["Gorizia", 13.6222, 45.9411, "abroad", "Italy."],
  ["Tarvisio", 13.5786, 46.5053, "abroad", "Italy."],
  ["Villach", 13.8558, 46.6103, "abroad", "Austria."],
  ["Klagenfurt", 14.3053, 46.6247, "abroad", "Austria.", true],
  ["Graz", 15.4395, 47.0707, "abroad", "Austria.", true],
  ["Zagreb", 15.9819, 45.815, "abroad", "Croatia.", true],
  ["Rijeka", 14.4422, 45.3271, "abroad", "Croatia.", true],
  ["Karlovac", 15.5553, 45.4929, "abroad", "Croatia."],
  ["Varaždin", 16.3366, 46.3057, "abroad", "Croatia."],
];

const slug = (name: string) =>
  name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const PLACES: readonly Place[] = RAW.map(([name, lon, lat, kind, blurb, major]) => {
  const raw = lonLatToWorld(lon, lat);
  // The coarse coastline can leave a harbour town a step into the sea.
  const spot = dryLandNear(raw.x, raw.z, WORLD_CELL * 3) ?? raw;
  return { id: slug(name), name, kind, blurb, lon, lat, x: spot.x, z: spot.z, major: major === true };
});

/** The closest named place and how far away it is, in world units. */
export function nearestPlace(x: number, z: number) {
  let best = PLACES[0]!;
  let distance = Infinity;
  for (const place of PLACES) {
    const away = Math.hypot(place.x - x, place.z - z);
    if (away < distance) {
      distance = away;
      best = place;
    }
  }
  return { place: best, distance };
}

let border: readonly (readonly [number, number])[] | null = null;

/** Slovenia's border as a closed ring of world-space XZ points. */
export function borderRing(): readonly (readonly [number, number])[] {
  border ??= SLOVENIA_BORDER.map(([lon, lat]) => {
    const spot = lonLatToWorld(lon, lat);
    return [spot.x, spot.z] as const;
  });
  return border;
}

/** Whether a world point lies inside Slovenia. */
export function inSlovenia(x: number, z: number) {
  const ring = borderRing();
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!;
    const b = ring[j]!;
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/** The border ring cut into steps no longer than `step` world units. */
export function borderPath(step: number) {
  const ring = borderRing();
  const out: Array<[number, number]> = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const parts = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let n = 0; n < parts; n++) out.push([a[0] + ((b[0] - a[0]) * n) / parts, a[1] + ((b[1] - a[1]) * n) / parts]);
  }
  return out;
}
