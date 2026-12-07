import { missionBudget, normalizeMission, type MissionConfig } from "./shipyard-mission";
/**
 * Ordinal Shipyard — BW-VESSEL-1 vessel blueprints.
 * Pure maths (no React / three.js): hull parameters, hydrostatic estimates
 * and the canonical blueprint JSON. Hydrostatics are integrated by Vessel.js from
 * the generated offset table (shipyard-lines.ts) — preliminary design, not a
 * class-society stability calculation.
 */
import { hullLines } from "@/lib/shipyard-lines";
import { normalizeModules, type FleetModules } from "./shipyard-modules";
import { normalizeLivery, type Livery } from "./shipyard-livery";
export type { Livery } from "./shipyard-livery";
import { estimateUsv, normalizeUsvConfig, type UsvConfig } from "./shipyard-usv-config";

export const SEAWATER_DENSITY = 1.025; // t/m³

export type KeelForm = "flat" | "vee" | "bulb";

/** Vessel role: picks deck outfitting and livery only; hydrostatics never depend on it. */
export type VesselType = "generic" | "naval" | "merchant" | "fishing" | "cruise" | "yacht" | "pwc" | "sail" | "usv";
export const VESSEL_TYPES: VesselType[] = ["generic", "naval", "merchant", "fishing", "cruise", "yacht", "pwc", "sail", "usv"];
export const TYPE_LABEL: Record<VesselType, string> = {
  generic: "General", naval: "Naval", merchant: "Merchant", fishing: "Fishing",
  cruise: "Cruise", yacht: "Yacht / speedboat", pwc: "Jet ski", sail: "Sail",
  usv: "Autonomous research vessel",
};

export type Hull = {
  name: string;
  loa: number; // length overall, m
  beam: number; // m
  depth: number; // keel to deck, m
  draft: number; // keel to waterline, m
  cb: number; // block coefficient 0.35–0.85
  kgRatio: number; // centre of gravity height as share of depth
  decks: number; // superstructure tiers 0–5
  bridgeAt: number; // superstructure position, 0 = stern, 1 = bow
  masts: number; // 0–3
  keel: KeelForm;
  type?: VesselType;
  usv?: UsvConfig;
  modules?: FleetModules;
  mission?: MissionConfig;
  /** Block-art image inscription shown on the vessel; look-only. */
  livery?: Livery;
  seed: number | null; // block height the hull was derived from, if any
};

export const LIMITS = {
  loa: [2.5, 300], beam: [0.8, 50], depth: [0.5, 30], draft: [0.15, 25],
  cb: [0.35, 0.85], kgRatio: [0.3, 0.9], decks: [0, 5], bridgeAt: [0.05, 0.95], masts: [0, 3],
} as const;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Keeps every value inside its range and the draft below the deck. */
export function normalizeHull(h: Hull): Hull {
  const depth = clamp(h.depth, ...LIMITS.depth);
  const out: Hull = {
    ...h,
    loa: clamp(h.loa, ...LIMITS.loa),
    beam: clamp(h.beam, ...LIMITS.beam),
    depth,
    draft: clamp(Math.min(h.draft, depth * 0.95), LIMITS.draft[0], LIMITS.draft[1]),
    cb: clamp(h.cb, ...LIMITS.cb),
    kgRatio: clamp(h.kgRatio, ...LIMITS.kgRatio),
    decks: Math.round(clamp(h.decks, ...LIMITS.decks)),
    bridgeAt: clamp(h.bridgeAt, ...LIMITS.bridgeAt),
    masts: Math.round(clamp(h.masts, ...LIMITS.masts)),
    ...(h.usv ? { usv: normalizeUsvConfig(h.usv) } : {}),
    ...(h.modules ? { modules: normalizeModules(h.modules) } : {}),
  };
  const livery = normalizeLivery(h.livery);
  if (livery) out.livery = livery; else delete out.livery;
  return out;
}

export type Hydrostatics = {
  volume: number; // m³ displaced
  displacement: number; // tonnes
  cw: number; // waterplane coefficient
  cb: number; // achieved block coefficient
  lwl: number; wetted: number; // m, m²
  waterplaneArea: number; // m²
  kb: number; bm: number; kg: number; gm: number; // m
  freeboard: number; // m
  rating: "unstable" | "tender" | "low-freeboard" | "seaworthy";
};

export function hydrostatics(input: Hull): Hydrostatics {
  const h = normalizeHull(input);
  const a = hullLines(h).attrs;
  const volume = a.Vs;
  const kg = h.depth * h.kgRatio;
  const gm = a.KB + a.BMt - kg;
  const freeboard = h.depth - h.draft;
  const rating = gm <= 0 ? "unstable" : gm < 0.15 ? "tender" : freeboard < h.depth * 0.15 ? "low-freeboard" : "seaworthy";
  return {
    volume, displacement: volume * SEAWATER_DENSITY, cw: a.Cwp, cb: a.Cb, waterplaneArea: a.Awp,
    lwl: a.LWL, wetted: a.As, kb: a.KB, bm: a.BMt, kg, gm, freeboard, rating,
  };
}

const A = (name: string, type: VesselType, loa: number, beam: number, depth: number, draft: number, cb: number, kgRatio: number, decks: number, bridgeAt: number, masts: number, keel: KeelForm): Hull =>
  ({ name, type, loa, beam, depth, draft, cb, kgRatio, decks, bridgeAt, masts, keel, seed: null });

export const ARCHETYPES: Hull[] = [
  A("Hal Skiff", "fishing", 18, 4.2, 2.4, 1.1, 0.42, 0.5, 1, 0.4, 1, "vee"),
  A("Nakamoto Freighter", "merchant", 180, 30, 18, 11, 0.8, 0.6, 4, 0.1, 0, "flat"),
  A("Satoshi Galleon", "sail", 46, 11, 7, 4.2, 0.55, 0.55, 2, 0.12, 3, "vee"),
  A("Citadel Carrier", "naval", 260, 38, 26, 11, 0.62, 0.58, 3, 0.6, 0, "bulb"),
  A("Void Cruiser", "naval", 120, 16, 11, 5.5, 0.48, 0.55, 3, 0.45, 1, "bulb"),
  A("Aegis Destroyer", "naval", 155, 20, 12.5, 6.3, 0.5, 0.55, 3, 0.6, 0, "bulb"),
  A("Sentinel Patrol Boat", "naval", 45, 7.5, 4.5, 2.2, 0.45, 0.52, 2, 0.55, 0, "vee"),
  A("Hashrate Bulk Carrier", "merchant", 225, 32, 20, 13, 0.84, 0.6, 4, 0.08, 0, "flat"),
  A("Mempool Stern Trawler", "fishing", 62, 13, 8, 5, 0.6, 0.56, 2, 0.72, 0, "vee"),
  A("Solstice Cruise Liner", "cruise", 290, 36, 22, 8.5, 0.68, 0.58, 5, 0.55, 0, "bulb"),
  A("Genesis Ocean Yacht", "yacht", 60, 11, 6, 3, 0.45, 0.55, 3, 0.5, 0, "vee"),
  A("Lightning Interceptor", "yacht", 12, 3, 1.6, 0.6, 0.4, 0.5, 1, 0.45, 0, "vee"),
  A("Apex HydroJet", "pwc", 3.3, 1.2, 0.75, 0.25, 0.42, 0.5, 0, 0.5, 0, "vee"),
  A("Wayfinder Modular USV", "usv", 6, 1.8, 0.85, 0.4, 0.48, 0.42, 0, 0.8, 0, "vee"),
];

/** Deterministic PRNG seeded from a block height number (not its hash). */
function rng(seed: number) {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KEELS: KeelForm[] = ["flat", "vee", "bulb"];

/** Same height → same hull on every device. */
export function hullFromHeight(height: number): Hull {
  const r = rng(Math.floor(height));
  const loa = Math.round(20 + r() * 200);
  const beam = +(loa / (4.5 + r() * 3.5)).toFixed(1);
  const depth = +(beam * (0.45 + r() * 0.3)).toFixed(1);
  const draft = +(depth * (0.45 + r() * 0.25)).toFixed(1);
  return normalizeHull({
    name: `Block ${height.toLocaleString("en-US")} Hull`,
    loa, beam, depth, draft,
    cb: +(0.45 + r() * 0.35).toFixed(2),
    kgRatio: +(0.5 + r() * 0.12).toFixed(2),
    decks: Math.floor(r() * 5),
    bridgeAt: +(0.1 + r() * 0.8).toFixed(2),
    masts: Math.floor(r() * 4),
    keel: KEELS[Math.floor(r() * 3)] ?? "vee",
    seed: Math.floor(height),
  });
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function blueprintJson(input: Hull) {
  const h = normalizeHull(input);
  const hs = hydrostatics(h);
  return {
    p: "bw-vessel-1",
    op: "blueprint",
    name: h.name.trim().slice(0, 64) || "Unnamed Vessel",
    ...(h.seed !== null ? { block_seed: h.seed } : {}),
    hull: {
      loa: r2(h.loa), beam: r2(h.beam), depth: r2(h.depth), draft: r2(h.draft), cb: r2(h.cb),
      kg_ratio: r2(h.kgRatio), keel: h.keel,
      superstructure: { decks: h.decks, pos: r2(h.bridgeAt) }, masts: h.masts,
    },
    ...(h.type && h.type !== "generic" ? { type: h.type } : {}),
    modules: normalizeModules(h.modules),
    ...(h.livery ? { livery: { inscription_id: h.livery.inscriptionId, placement: h.livery.placement } } : {}),
    ...(h.mission ? { mission: normalizeMission(h.mission), mission_budget: { ...missionBudget(normalizeMission(h.mission)), basis: "user-entered figures only; not datasheet-verified or operational" } } : {}),
    ...(h.type !== "usv" ? {
      systems: normalizeUsvConfig(h.usv ?? { propulsion: h.type === "pwc" ? "waterjets" : "shaft" }),
      systems_estimates: { ...estimateUsv(normalizeUsvConfig(h.usv ?? { propulsion: h.type === "pwc" ? "waterjets" : "shaft" }), h, hs.wetted, hs.waterplaneArea), basis: "research planning only; equipment mass does not update KG; not engineered print parts" },
    } : {}),
    ...(h.type === "usv" ? {
      usv: normalizeUsvConfig(h.usv),
      usv_estimates: { ...estimateUsv(normalizeUsvConfig(h.usv), h, hs.wetted, hs.waterplaneArea), basis: "research planning only; USD inputs are user assumptions; not print-ready or operational autonomy" },
    } : {}),
    estimates: {
      displacement_t: Math.round(hs.displacement),
      waterplane_m2: Math.round(hs.waterplaneArea),
      gm_m: r2(hs.gm),
      freeboard_m: r2(hs.freeboard),
      rating: hs.rating,
    },
  };
}

/** Reads a BW-VESSEL-1 JSON back into a hull; null when it isn't one. */
export function parseBlueprint(text: string): Hull | null {
  try {
    const j = JSON.parse(text) as Record<string, unknown>;
    if (j["p"] !== "bw-vessel-1") return null;
    const hull = j["hull"] as Record<string, unknown> | undefined;
    if (!hull) return null;
    const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
    const ss = (hull["superstructure"] ?? {}) as Record<string, unknown>;
    const keel = KEELS.includes(hull["keel"] as KeelForm) ? (hull["keel"] as KeelForm) : "vee";
    return normalizeHull({
      name: typeof j["name"] === "string" ? j["name"] : "Imported Vessel",
      loa: num(hull["loa"], 40), beam: num(hull["beam"], 8), depth: num(hull["depth"], 5),
      draft: num(hull["draft"], 3), cb: num(hull["cb"], 0.6), kgRatio: num(hull["kg_ratio"], 0.6),
      decks: num(ss["decks"], 1), bridgeAt: num(ss["pos"], 0.3), masts: num(hull["masts"], 0), keel,
      type: VESSEL_TYPES.includes(j["type"] as VesselType) ? (j["type"] as VesselType) : "generic",
      ...(j["type"] === "usv" ? { usv: normalizeUsvConfig(j["usv"]) } : j["systems"] ? { usv: normalizeUsvConfig(j["systems"]) } : {}),
      ...(j["mission"] ? { mission: normalizeMission(j["mission"]) } : {}),
      ...(j["modules"] ? { modules: normalizeModules(j["modules"]) } : {}),
      ...(normalizeLivery(j["livery"]) ? { livery: normalizeLivery(j["livery"])! } : {}),
      seed: typeof j["block_seed"] === "number" ? j["block_seed"] : null,
    });
  } catch {
    return null;
  }
}
