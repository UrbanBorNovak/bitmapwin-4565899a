/**
 * Ordinal Shipyard hull lines: a parametric offset table (stations × waterlines
 * half-breadths) whose hydrostatics are integrated by Vessel.js (shiplab).
 * Pure maths, no React / three.js. The renderer samples the same halfBreadth().
 */
import { Vessel } from "@/lib/vendor/vessel.js";
import type { VesselHullAttributesAtDraft } from "@/lib/vendor/vessel";
import type { Hull } from "@/lib/shipyard";

export const STATIONS = Array.from({ length: 31 }, (_, i) => i / 30);
// Denser near the keel, where sections change fastest.
export const WATERLINES = Array.from({ length: 17 }, (_, i) => Math.pow(i / 16, 1.4));

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Raw half-breadth (share of half beam) at u (0 stern → 1 bow), zr (0 keel → 1 deck). */
function rawHalfBreadth(h: Hull, f: number, u: number, zr: number): number {
  const d = Math.min(0.95, h.draft / h.depth);
  // Plan: parallel midbody grows with fullness, sharp stem, transom stern.
  const pm = 0.62 * Math.pow(f, 1.4);
  const mid = 0.47;
  const a = Math.max(0.04, mid - pm * 0.45), b = Math.min(0.96, mid + pm * 0.55);
  const transom = 0.3 + 0.45 * f;
  // Above the waterline the deck line is fuller than the waterplane (flare).
  const lift = clamp01((zr - d * 0.5) / (1 - d * 0.5));
  let plan: number;
  if (u >= b) {
    const t = (u - b) / (1 - b);
    const e = 1.5 + 2.6 * f;
    plan = 1 - Math.pow(t, e * (1 - 0.45 * lift) + 0.5 * lift);
  } else if (u <= a) {
    const t = (a - u) / a;
    plan = 1 - (1 - (transom + 0.25 * lift)) * Math.pow(t, 1.7 + 2.2 * f);
  } else plan = 1;
  plan = clamp01(plan);

  // Keel profile: stern cut-up aft, raked forefoot forward.
  const sternRise = u < 0.12 ? d * 0.85 * Math.pow(1 - u / 0.12, 1.6) : 0;
  const foreRise = u > 0.93 ? d * 0.9 * Math.pow((u - 0.93) / 0.07, 2) : 0;
  const keelZ = Math.max(sternRise, h.keel === "bulb" ? 0 : foreRise);

  let y = 0;
  if (zr >= keelZ && plan > 0) {
    const local = clamp01((zr - keelZ) / Math.max(0.02, d - keelZ));
    const ends = plan * plan;
    // Bilge exponent: high = boxy midship section, low = V / round.
    let n = 1 + (1.2 + 11 * f * f) * ends;
    if (h.keel === "vee") n = 1 + (n - 1) * 0.45;
    const flat = h.keel === "flat" ? 0.55 * f * ends : h.keel === "bulb" ? 0.35 * f * ends : 0.04;
    let sec = flat + (1 - flat) * (1 - Math.pow(1 - local, n));
    if (zr > d) sec += (u > 0.65 ? 0.1 * ((u - 0.65) / 0.35) : 0) * ((zr - d) / (1 - d)); // bow flare
    y = plan * sec;
  }
  if (h.keel === "bulb") {
    const bu = (u - 0.975) / 0.055, bz = (zr - d * 0.38) / (d * 0.3);
    const r = 1 - bu * bu - bz * bz;
    if (r > 0 && u <= 1.0) y = Math.max(y, 0.2 * Math.sqrt(r));
  }
  return Math.max(0, y);
}

export type HullLines = {
  fullness: number;
  halfBreadth: (u: number, zr: number) => number; // share of BOA/2, max 1
  table: (number | null)[][];
  attrs: VesselHullAttributesAtDraft;
};

function build(h: Hull, f: number) {
  let max = 0;
  for (const zr of WATERLINES) for (const u of STATIONS) max = Math.max(max, rawHalfBreadth(h, f, u, zr));
  const k = max > 0 ? 1 / max : 1;
  const halfBreadth = (u: number, zr: number) => Math.min(1, rawHalfBreadth(h, f, u, zr) * k);
  const table = WATERLINES.map((zr) => STATIONS.map((u) => halfBreadth(u, zr)));
  const vh = new Vessel.Hull({
    halfBreadths: { waterlines: WATERLINES, stations: STATIONS, table },
    attributes: { LOA: h.loa, BOA: h.beam, Depth: h.depth },
  });
  return { halfBreadth, table, attrs: vh.calculateAttributesAtDraft(h.draft) };
}

/** Lines whose Vessel.js block coefficient at the design draft matches h.cb as closely as the form allows. */
export function hullLines(h: Hull): HullLines {
  let lo = 0, hi = 1;
  let best = build(h, 0.5), bestF = 0.5;
  for (let i = 0; i < 12; i++) {
    const f = (lo + hi) / 2;
    const r = build(h, f);
    if (Math.abs(r.attrs.Cb - h.cb) < Math.abs(best.attrs.Cb - h.cb)) { best = r; bestF = f; }
    if (r.attrs.Cb < h.cb) lo = f; else hi = f;
  }
  return { fullness: bestF, ...best };
}
