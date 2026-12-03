/**
 * Ordinal Shipyard — BW-VESSEL-1 vessel blueprints.
 * Pure maths (no React / three.js): hull parameters, hydrostatic estimates
 * and the canonical blueprint JSON. Formulas are standard preliminary-design
 * approximations, not a class-society stability calculation.
 */
export const SEAWATER_DENSITY = 1.025; // t/m³

export type KeelForm = "flat" | "vee" | "bulb";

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
  seed: number | null; // block height the hull was derived from, if any
};

export const LIMITS = {
  loa: [8, 300], beam: [2, 50], depth: [1, 30], draft: [0.5, 25],
  cb: [0.35, 0.85], kgRatio: [0.3, 0.9], decks: [0, 5], bridgeAt: [0.05, 0.95], masts: [0, 3],
} as const;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Keeps every value inside its range and the draft below the deck. */
export function normalizeHull(h: Hull): Hull {
  const depth = clamp(h.depth, ...LIMITS.depth);
  return {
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
  };
}

export type Hydrostatics = {
  volume: number; // m³ displaced
  displacement: number; // tonnes
  cw: number; // waterplane coefficient
  waterplaneArea: number; // m²
  kb: number; bm: number; kg: number; gm: number; // m
  freeboard: number; // m
  rating: "unstable" | "tender" | "low-freeboard" | "seaworthy";
};

export function hydrostatics(input: Hull): Hydrostatics {
  const h = normalizeHull(input);
  const { loa: L, beam: B, draft: T, depth: D, cb } = h;
  const volume = L * B * T * cb;
  const displacement = volume * SEAWATER_DENSITY;
  const cw = (1 + 2 * cb) / 3; // Schneekluth approximation
  const waterplaneArea = L * B * cw;
  const kb = T * (5 / 6 - cb / (3 * cw)); // Morrish
  const ci = (cw * cw) / 11.75; // transverse inertia coefficient
  const bm = (ci * B * B) / (cb * T);
  const kg = D * h.kgRatio;
  const gm = kb + bm - kg;
  const freeboard = D - T;
  const rating = gm <= 0 ? "unstable" : gm < 0.15 ? "tender" : freeboard < D * 0.15 ? "low-freeboard" : "seaworthy";
  return { volume, displacement, cw, waterplaneArea, kb, bm, kg, gm, freeboard, rating };
}

export const ARCHETYPES: Hull[] = [
  { name: "Hal Skiff", loa: 18, beam: 4.2, depth: 2.4, draft: 1.1, cb: 0.42, kgRatio: 0.5, decks: 1, bridgeAt: 0.4, masts: 1, keel: "vee", seed: null },
  { name: "Nakamoto Freighter", loa: 180, beam: 30, depth: 18, draft: 11, cb: 0.8, kgRatio: 0.6, decks: 4, bridgeAt: 0.1, masts: 0, keel: "flat", seed: null },
  { name: "Satoshi Galleon", loa: 46, beam: 11, depth: 7, draft: 4.2, cb: 0.55, kgRatio: 0.55, decks: 2, bridgeAt: 0.12, masts: 3, keel: "vee", seed: null },
  { name: "Citadel Carrier", loa: 260, beam: 38, depth: 26, draft: 11, cb: 0.62, kgRatio: 0.58, decks: 3, bridgeAt: 0.6, masts: 0, keel: "bulb", seed: null },
  { name: "Void Cruiser", loa: 120, beam: 16, depth: 11, draft: 5.5, cb: 0.48, kgRatio: 0.55, decks: 3, bridgeAt: 0.45, masts: 1, keel: "bulb", seed: null },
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
      seed: typeof j["block_seed"] === "number" ? j["block_seed"] : null,
    });
  } catch {
    return null;
  }
}
