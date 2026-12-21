/**
 * WILD BIOMES — which kind of wild ground a world point is, read from the real
 * country under it: above the tree line the Alps are polar, the hills and
 * mountains below them are forest (most of Slovenia is), and the farmed
 * lowlands, the Pannonian plain, the Karst and the coast are meadow. Slovenia
 * has no desert, so no point of the Oasis is one.
 */
import { TREE_LINE_M } from "@/lib/slovenia-land";
import { elevationMetres } from "@/lib/slovenia-relief";
import type { WildBiome } from "@/lib/bestiary";

/** Metres where farmland gives way to forest. */
export const FOREST_FROM_M = 420;

export function wildBiomeAt(x: number, z: number): WildBiome {
  const metres = elevationMetres(x, z);
  if (metres > TREE_LINE_M) return "polar";
  if (metres > FOREST_FROM_M) return "forest";
  return "meadow";
}
