/** Studio-space hull frame shared by the drydock and the type outfitting kit. */
export type Frame = { L: number; B: number; D: number; T: number; s: number; hb: (u: number, zr: number) => number };

/** Sheer: deck rises toward the bow and slightly at the stern. */
export const sheer = (u: number, D: number) => D * (0.14 * Math.pow(Math.max(0, 2 * u - 1), 2) + 0.04 * Math.pow(Math.max(0, 1 - 2 * u), 2));

export const pt = (f: Frame, u: number, zr: number, side: number) => {
  const y = zr * f.D + sheer(u, f.D) * zr;
  const rake = u > 0.85 ? Math.pow((u - 0.85) / 0.15, 2) * zr * f.D * 0.4 : 0; // raked stem
  return [(u - 0.5) * f.L + rake, y, side * (f.B / 2) * f.hb(u, zr)] as const;
};

type Outline = { type?: string | undefined; masts: number; cb: number; decks: number; bridgeAt: number };
/** Superstructure tier height and length, shared by the bridge drawing and anything mounted on it. */
export const tierHeight = (f: Frame) => Math.max(2.6 * f.s, f.D * 0.16);
export const superLen = (f: Frame, h: Outline) =>
  f.L * (h.type === "cruise" ? 0.62 : h.type === "yacht" ? 0.34 : h.type === "naval" ? 0.2 : h.type === "fishing" ? 0.16 : h.masts > 0 ? 0.1 : h.cb > 0.7 ? 0.09 : 0.15);
/** Traditional wooden rig only on sailing (and unspecified) hulls; every other role gets a steel mast. */
export const sailRig = (h: { type?: string | undefined }) => !h.type || h.type === "sail" || h.type === "generic";
/** Deck stretches (fractions of length) owned by role equipment; masts never step inside them. */
export const reservedZones = (h: Outline): [number, number][] =>
  h.type === "naval" ? [[0.64, 0.87], [0.02, 0.17]] : [];
/** Mast stations and heights, shared by the rig drawing and the sail livery. */
export const mastLayout = (f: Frame, h: Outline) => Array.from({ length: h.masts }, (_, i) => {
  const square = h.cb >= 0.5;
  let u = h.masts === 1 ? 0.58 : 0.25 + (i / (h.masts - 1)) * 0.5;
  // Keep masts (and their yards) clear of the superstructure block.
  if (h.decks > 0) {
    const clear = superLen(f, h) / f.L / 2 + 0.06;
    if (Math.abs(u - h.bridgeAt) < clear) {
      const fwd = h.bridgeAt + clear, aft = h.bridgeAt - clear;
      u = (u >= h.bridgeAt && fwd <= 0.84) || aft < 0.12 ? Math.min(0.84, fwd) : aft;
    }
  }
  // Keep masts out of role deck zones (naval gun/VLS forward, helideck aft).
  for (const [a, b] of reservedZones(h)) {
    if (u > a && u < b) u = u - a < b - u && a - 0.02 > 0.12 ? a - 0.02 : Math.min(0.9, b + 0.02);
  }
  const main = i === Math.floor(h.masts / 2);
  return { u, main, square, mh: (sailRig(h) ? f.B * (square ? 2.6 : 3.2) : Math.max(f.B * 0.9, tierHeight(f) * 3)) * (main ? 1 : 0.85), r: f.L * 0.0045 };
});

/**
 * Deck-edge stretches (fractions of length) where the guard rail is left open because
 * role equipment reaches the deck edge there. Rails stop with an end post at each gap.
 */
export const railGaps = (h: Outline & { loa?: number; beam?: number }): [number, number][] => {
  if (h.type === "naval" && (h.loa ?? 0) >= 200 && (h.beam ?? 0) >= 30) return [[0, 1]]; // carrier: flight deck overhangs the edge
  if (h.type === "naval") return (h.loa ?? 0) > 80 ? [[0, 0.17]] : []; // helideck uses safety nets, not rails
  if (h.type === "fishing") return [[0, 0.25]]; // open stern working deck: gallows, ramp, net drums
  return [];
};
export const inGap = (u: number, gaps: [number, number][]) => gaps.some(([a, b]) => u >= a && u <= b);

/** Shared taper-aware dimensions; keep windows and artwork on the actual deckhouse. */
export function deckhouseTier(f: Frame, h: Outline, i = 0) {
  const length = superLen(f, h) * (1 - i * 0.12);
  const from = Math.max(0, h.bridgeAt - length / f.L / 2);
  const to = Math.min(1, h.bridgeAt + length / f.L / 2);
  const beam = Math.min(...Array.from({ length: 65 }, (_, n) => f.B * f.hb(from + (to - from) * n / 64, 1)));
  return { length, width: beam * (0.86 - i * 0.07), from, to };
}
/** Exact rail runs, including boundary posts outside the deckhouse and lifeboat footprint. */
export function railRuns(f: Frame, h: Outline & { loa?: number; beam?: number }) {
  const gaps = railGaps(h);
  if (h.decks > 0 && !gaps.some(([a, b]) => a === 0 && b === 1)) {
    const tier = deckhouseTier(f, h);
    const margin = Math.max(0.025, 0.04 / f.L);
    gaps.push([Math.max(0, tier.from - margin), Math.min(1, tier.to + margin)]);
  }
  const sorted = gaps.sort((a, b) => a[0] - b[0]);
  const runs: number[][] = [];
  let start = 1 / 48;
  for (const [a, b] of [...sorted, [47 / 48, 1] as [number, number]]) {
    const end = Math.min(a, 47 / 48);
    if (end > start) runs.push([start, ...Array.from({ length: 47 }, (_, i) => (i + 1) / 48).filter(u => u > start && u < end), end]);
    start = Math.max(start, b);
  }
  return runs;
}
