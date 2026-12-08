import { deckhouseTier, sheer, tierHeight, type Frame } from "./ship-frame";

type CruiseHull = { type?: string; masts: number; cb: number; decks: number; bridgeAt: number };
/** Appearance-only mounts derived from the actual deckhouse, not its untapered beam. */
export function cruiseRoof(f: Frame, h: CruiseHull) {
  const t = tierHeight(f);
  const roof = deckhouseTier(f, h, Math.max(0, h.decks - 1));
  return { t, length: roof.length, width: roof.width, x: (h.bridgeAt - 0.5) * f.L, y: f.D + sheer(h.bridgeAt, f.D) + h.decks * t };
}

export function cruiseBoatMount(f: Frame, h: CruiseHull, u: number, side: number) {
  const t = tierHeight(f), radius = t * 0.22;
  const house = deckhouseTier(f, h, Math.min(1, Math.max(0, h.decks - 1)));
  const y = f.D + sheer(u, f.D);
  const z = side * (house.width / 2 + radius * 0.55 + t * 0.16);
  return { x: (u - 0.5) * f.L, y, z, t, radius, inboard: side * (house.width / 2 + t * 0.04), centreY: y + t * 1.2, cradleY: y + t * 1.2 - radius, boomY: y + t * 1.85 };
}