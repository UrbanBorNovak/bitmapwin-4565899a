/** Block-art livery: one image inscription shown on the vessel (look-only, never read by hydrostatics). */
export type LiveryPlacement = "sail" | "flightdeck" | "bow" | "bridge";
export type Livery = { inscriptionId: string; placement: LiveryPlacement };

export const LIVERY_PLACEMENTS: { id: LiveryPlacement; label: string }[] = [
  { id: "sail", label: "SAIL" },
  { id: "flightdeck", label: "FLIGHT DECK" },
  { id: "bow", label: "BOW" },
  { id: "bridge", label: "BRIDGE" },
];

const ID = /^[0-9a-f]{64}i\d+$/;
export const isInscriptionId = (v: string) => ID.test(v.trim().toLowerCase());

export function normalizeLivery(v: unknown): Livery | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const raw = o["inscriptionId"] ?? o["inscription_id"];
  const id = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!ID.test(id)) return null;
  const p = o["placement"];
  const placement = LIVERY_PLACEMENTS.some((x) => x.id === p) ? (p as LiveryPlacement) : "bow";
  return { inscriptionId: id, placement };
}

/** Where the art actually goes on this vessel: a placement the ship lacks falls back to one it has. */
export function effectivePlacement(p: LiveryPlacement, h: { masts: number; decks: number; type?: string | undefined; loa: number; beam: number }): LiveryPlacement {
  const carrier = h.type === "naval" && h.loa >= 200 && h.beam >= 30;
  const wooden = !h.type || h.type === "sail" || h.type === "generic";
  if (p === "sail" && h.masts === 0) return "bow";
  if (p === "sail" && !wooden) return carrier ? "flightdeck" : h.decks > 0 ? "bridge" : "bow";
  if (p === "bridge" && (h.decks === 0 || carrier)) return carrier ? "flightdeck" : "bow";
  return p;
}

export const liveryUrl = (id: string) => `https://ordinals.com/content/${id}`;
/** Same-origin relay for WebGL textures (ordinals.com content is not CORS-readable everywhere). */
export const liveryTextureUrl = (id: string) => `/api/public/inscription/${id}`;
