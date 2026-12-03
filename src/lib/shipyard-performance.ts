/**
 * Ordinal Shipyard performance estimates (pure maths, no React / three.js):
 * large-angle stability (GZ curve + IMO 2008 IS Code general criteria) and
 * calm-water resistance / powering (ITTC-1957 friction + form factor +
 * simplified wave-making term). Preliminary-design figures only.
 */
import type { Hull, Hydrostatics } from "@/lib/shipyard";

const G = 9.81;
const RHO = 1025; // kg/m³ seawater
const NU = 1.188e-6; // m²/s kinematic viscosity at 15 °C
const KN = 0.5144; // m/s per knot
const DEG = Math.PI / 180;

export type GzPoint = { deg: number; gz: number };
export type Stability = {
  curve: GzPoint[];
  deckEdgeDeg: number;
  maxGz: number; maxGzDeg: number; vanishingDeg: number;
  area30: number; area40: number; area30to40: number; // m·rad
  criteria: { label: string; value: number; limit: number; unit: string; pass: boolean }[];
};

/** Wall-sided GZ up to deck-edge immersion, then a linear fade to the vanishing angle. */
export function gzCurve(h: Hull, hs: Hydrostatics): Stability {
  const deckEdge = Math.atan2(2 * Math.max(0, hs.freeboard), h.beam);
  const fbRatio = Math.min(1, hs.freeboard / h.beam);
  const vanish = Math.min(90 * DEG, deckEdge + (30 + 45 * fbRatio) * DEG);
  const wall = (p: number) => Math.sin(p) * (hs.gm + 0.5 * hs.bm * Math.tan(p) ** 2);
  const gzDeck = wall(deckEdge);
  const gzAt = (p: number) => {
    if (p <= deckEdge) return wall(p);
    if (p >= vanish) return gzDeck <= 0 ? wall(p) : -0.1 * (p - vanish);
    return gzDeck * (1 - (p - deckEdge) / (vanish - deckEdge)) ** 1.3;
  };
  const curve: GzPoint[] = [];
  for (let d = 0; d <= 90; d += 1) curve.push({ deg: d, gz: gzAt(d * DEG) });
  const area = (a: number, b: number) => {
    let s = 0;
    for (let d = a; d < b; d++) s += ((curve[d]!.gz + curve[d + 1]!.gz) / 2) * DEG;
    return s;
  };
  let maxGz = -Infinity, maxGzDeg = 0;
  for (const p of curve) if (p.gz > maxGz) { maxGz = p.gz; maxGzDeg = p.deg; }
  const firstNeg = curve.find((p) => p.deg > 0 && p.gz <= 0);
  const vanishingDeg = hs.gm <= 0 ? 0 : firstNeg ? firstNeg.deg : 90;
  const area30 = area(0, 30), area40 = area(0, 40), area30to40 = area(30, 40);
  const gz30 = curve[30]!.gz;
  const criteria = [
    { label: "Area 0–30°", value: area30, limit: 0.055, unit: "m·rad" },
    { label: "Area 0–40°", value: area40, limit: 0.09, unit: "m·rad" },
    { label: "Area 30–40°", value: area30to40, limit: 0.03, unit: "m·rad" },
    { label: "GZ at 30°", value: gz30, limit: 0.2, unit: "m" },
    { label: "Angle of max GZ", value: maxGzDeg, limit: 25, unit: "°" },
    { label: "Initial GM", value: hs.gm, limit: 0.15, unit: "m" },
  ].map((c) => ({ ...c, pass: c.value >= c.limit }));
  return { curve, deckEdgeDeg: deckEdge / DEG, maxGz, maxGzDeg, vanishingDeg, area30, area40, area30to40, criteria };
}

export type PowerPoint = { kn: number; fn: number; rt: number; pe: number; pb: number };

/** Total calm-water resistance (kN) and effective/brake power (kW) at a speed in knots. */
export function powerAt(h: Hull, hs: Hydrostatics, kn: number): PowerPoint {
  const V = kn * KN, L = Math.max(1, hs.lwl);
  const fn = V / Math.sqrt(G * L);
  const rn = Math.max(1e5, (V * L) / NU);
  const cf = 0.075 / (Math.log10(rn) - 2) ** 2;
  const k = 0.1 + 1.6 * (h.cb * h.beam / L) ** 1.2 + 0.2 * (h.draft / L);
  const cp = Math.min(0.9, hs.cb / 0.97); // prismatic ≈ Cb / Cm for a typical midship section
  const cw = 0.03 * cp ** 2 * Math.max(0, fn - 0.12) ** 2 * (1 + 6 * Math.max(0, fn - 0.3)) * (h.keel === "bulb" ? 0.85 : 1);
  const ca = 0.0004;
  const rt = 0.5 * RHO * hs.wetted * V * V * (cf * (1 + k) + ca + cw) / 1000;
  const pe = rt * V; // kW
  return { kn, fn, rt, pe, pb: pe / 0.65 };
}

export function powerCurve(h: Hull, hs: Hydrostatics, maxKn = 30): PowerPoint[] {
  return Array.from({ length: maxKn }, (_, i) => powerAt(h, hs, i + 1));
}

/** Natural roll period (s), IMO weather criterion approximation. */
export function rollPeriod(h: Hull, hs: Hydrostatics): number | null {
  if (hs.gm <= 0) return null;
  const C = 0.373 + 0.023 * (h.beam / h.draft) - 0.043 * (hs.lwl / 100);
  return (2 * C * h.beam) / Math.sqrt(hs.gm);
}

/** Simple heave/pitch periods for the sea-trial animation (s). */
export function seaPeriods(h: Hull, hs: Hydrostatics) {
  return { roll: rollPeriod(h, hs), heave: 2 * Math.PI * Math.sqrt(h.draft / G) * 1.6, pitch: 1.8 * Math.sqrt(hs.lwl) * 0.6 };
}
