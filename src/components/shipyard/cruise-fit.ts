import { deckhouseTier, sheer, tierHeight, type Frame } from "./ship-frame";

type CruiseHull = { type?: string; masts: number; cb: number; decks: number; bridgeAt: number };
/** Appearance-only mounts derived from the actual deckhouse, not its untapered beam. */
export function cruiseRoof(f: Frame, h: CruiseHull) {
  const t = tierHeight(f);
  const roof = deckhouseTier(f, h, Math.max(0, h.decks - 1));
  return { t, length: roof.length, width: roof.width, x: (h.bridgeAt - 0.5) * f.L, y: f.D + sheer(h.bridgeAt, f.D) + h.decks * t };
}

/** Raised basin: its floor stays above the roof and the flume empties inside its walls. */
export function cruisePool(roof: ReturnType<typeof cruiseRoof>) {
  const { t, length, width } = roof;
  return { x: length * 0.29, z: 0, length: length * 0.29, width: width * 0.55,
    wall: Math.min(t * 0.1, width * 0.04), floor: t * 0.04, bottom: t * 0.08,
    water: t * 0.43, rim: t * 0.55 };
}

export function cruiseSlideLayout(roof: ReturnType<typeof cruiseRoof>) {
  const { t, length, width } = roof, pool = cruisePool(roof);
  const radius = Math.min(t * 0.18, width * 0.065);
  const x = -length * 0.32, z = -width * 0.28, height = t * 1.6;
  const points: [number, number, number][] = [
    [x + t * 0.35, height + radius, z],
    [-length * 0.15, t * 1.35, z - width * 0.04],
    [length * 0.02, t * 0.95, -width * 0.18],
    [length * 0.14, pool.rim + radius + t * 0.1, 0],
    [length * 0.21, pool.water + radius, 0],
    [length * 0.25, pool.water + radius, 0],
  ];
  return { radius, x, z, height, points };
}

export function cruiseBoatMount(f: Frame, h: CruiseHull, u: number, side: number) {
  const t = tierHeight(f), radius = t * 0.22;
  const house = deckhouseTier(f, h, Math.min(1, Math.max(0, h.decks - 1)));
  const y = f.D + sheer(u, f.D);
  const z = side * (house.width / 2 + radius * 0.55 + t * 0.16);
  return { x: (u - 0.5) * f.L, y, z, t, radius, inboard: side * (house.width / 2 + t * 0.04), centreY: y + t * 1.2, cradleY: y + t * 1.2 - radius, boomY: y + t * 1.85 };
}