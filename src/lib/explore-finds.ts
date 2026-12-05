/**
 * Server-checkable shape of an Oasis exploration find. A district must be a real
 * atlas district; a ruin key must be a grid cell where a ruin can spawn.
 * Pure — shared by the server recorder and its tests.
 */
import { atlasDistrictBySlug } from "@/lib/atlas-places";

/** Recorded finds allowed per account inside FIND_WINDOW_MS (walking pace). */
export const FIND_RATE_LIMIT = 6;
export const FIND_WINDOW_MS = 60_000;

/** Mirrors the ruin placement roll in ClayShrines (hash salt 301 ≤ 0.28). */
function ruinRoll(x: number, z: number) {
  const n = Math.sin(x * 83.7 + z * 197.3 + 301 * 61.9) * 49_731.3157;
  return n - Math.floor(n);
}

export function isValidFind(kind: "districts" | "ruins", key: string): boolean {
  if (kind === "districts") {
    const d = atlasDistrictBySlug(key);
    return !!d && d.slug === key;
  }
  const m = /^(-?\d{1,6}):(-?\d{1,6})$/.exec(key);
  if (!m) return false;
  return ruinRoll(Number(m[1]), Number(m[2])) <= 0.28;
}
