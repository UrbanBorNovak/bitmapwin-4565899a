/** Dimensioned plan data from the engineering hull lines (Vessel.js offsets), never the drydock display geometry. */
import { hullLines, STATIONS, WATERLINES } from "./shipyard-lines";
import { normalizeHull, type Hull } from "./shipyard";

export type Pt = [number, number];
export type Plans = {
  loa: number; beam: number; depth: number; draft: number;
  /** Side view: keel-to-deck outline per waterline extent (x along length, z height), metres. */
  profile: Pt[];
  /** Top view: one half-breadth curve per waterline (x, y), metres. */
  waterlines: { z: number; pts: Pt[] }[];
  /** Cross sections: one curve per station (y, z), metres. */
  sections: { x: number; aft: boolean; pts: Pt[] }[];
  /** Offset table rows: z (m) then half-breadth (m) at each listed station. */
  offsets: { stationsM: number[]; rows: { z: number; y: number[] }[] };
};

export function hullPlans(input: Hull): Plans {
  const h = normalizeHull(input);
  const { halfBreadth } = hullLines(h);
  const half = h.beam / 2;
  const waterlines = WATERLINES.map((zr) => ({ z: zr * h.depth, pts: STATIONS.map((u) => [u * h.loa, halfBreadth(u, zr) * half] as Pt) }));
  const sections = STATIONS.filter((_, i) => i % 3 === 0).map((u) => ({ x: u * h.loa, aft: u < 0.5, pts: WATERLINES.map((zr) => [halfBreadth(u, zr) * half, zr * h.depth] as Pt) }));
  const bottom: Pt[] = [], top: Pt[] = [];
  for (const zr of WATERLINES) {
    const wet = STATIONS.filter((u) => halfBreadth(u, zr) > 1e-3);
    if (!wet.length) continue;
    bottom.push([wet[0]! * h.loa, zr * h.depth]);
    top.push([wet[wet.length - 1]! * h.loa, zr * h.depth]);
  }
  const profile = bottom.length ? [...bottom, ...top.reverse(), bottom[0]!] : [];
  const pick = STATIONS.filter((_, i) => i % 3 === 0);
  const offsets = {
    stationsM: pick.map((u) => u * h.loa),
    rows: WATERLINES.filter((_, i) => i % 2 === 0).map((zr) => ({ z: zr * h.depth, y: pick.map((u) => halfBreadth(u, zr) * half) })),
  };
  return { loa: h.loa, beam: h.beam, depth: h.depth, draft: h.draft, profile, waterlines, sections, offsets };
}
