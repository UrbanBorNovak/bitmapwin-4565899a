/**
 * Shipyard → Oasis test sail. Turns a Shipyard hull into an Oasis water ride:
 * handling comes from the hull's own preliminary estimates (length, displacement,
 * hull speed), scaled for play. Device-local only: no ownership, no rewards.
 */
import { blueprintJson, hydrostatics, normalizeHull, parseBlueprint, type Hull } from "@/lib/shipyard";
import type { RideSpec } from "@/lib/world-vehicle";

export const SHIPYARD_RIDE_ID = "shipyard-vessel";
const STORE = "bw-shipyard-testsail";
const PENDING = "bw-shipyard-testsail-launch";
/** metres per avatar height in the Oasis */
const AVATAR_M = 1.8;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Estimated cruise speed in knots: Froude 0.3 for displacement hulls, typical planing speeds for jet skis and sport boats. */
export function cruiseKnots(h: Hull) {
  // Planing craft are not length-limited: typical jet ski / sport boat speeds.
  if (h.type === "pwc") return 50;
  if (h.type === "yacht" && h.loa < 30) return 35;
  const fn = h.cb < 0.45 ? 0.45 : 0.3;
  return (fn * Math.sqrt(9.81 * Math.max(2, h.loa))) / 0.5144;
}

export function shipyardRide(input: Hull): RideSpec {
  const h = normalizeHull(input);
  const hs = hydrostatics(h);
  const fit = clamp(h.loa / AVATAR_M, 2, 40);
  const kn = cruiseKnots(h);
  const tons = Math.max(0.1, hs.displacement);
  const heavy = Math.log10(tons); // 0 = 1 t, 4 = 10,000 t
  return {
    id: SHIPYARD_RIDE_ID,
    label: `${h.name.toUpperCase()} · SHIPYARD TEST`,
    inscription: "",
    procedural: "shipyard",
    kind: "water",
    fit,
    speed: clamp(1.2 + kn / 10, 1.2, 6),
    sprint: 1.12,
    turn: clamp(1.3 - heavy * 0.22, 0.3, 1.4),
    turnRadius: clamp(fit * 1.3, 2, 40),
    lean: h.type === "pwc" ? 0.8 : 0.3,
    accel: clamp(1.8 - heavy * 0.4, 0.12, 1.8),
    brake: clamp(1.5 - heavy * 0.35, 0.1, 1.5),
    grip: clamp(0.9 - heavy * 0.2, 0.1, 0.9),
    trail: "wake",
    voice: "boat",
    maxHull: Math.round(clamp(60 + tons * 0.05, 60, 600)),
    armor: h.type === "naval" ? 0.35 : 0.15,
    occupantExposure: h.loa < 10 ? 0.5 : 0.15,
  };
}

/** Saves the vessel for the Oasis and asks the next Oasis load to seat you in it at sea. */
export function queueTestSail(h: Hull) {
  localStorage.setItem(STORE, JSON.stringify(blueprintJson(h)));
  localStorage.setItem(PENDING, "1");
}

export function loadTestVessel(): Hull | null {
  try {
    const raw = localStorage.getItem(STORE);
    return raw ? parseBlueprint(raw) : null;
  } catch {
    return null;
  }
}

export function takePendingLaunch() {
  const pending = localStorage.getItem(PENDING) === "1";
  localStorage.removeItem(PENDING);
  return pending;
}
