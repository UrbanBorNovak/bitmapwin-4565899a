/**
 * Where a saved Shipyard vessel waits when it is not being sailed: on the water
 * just off Koper, Slovenia's real port. Derived from the coast the Oasis
 * already draws, so the berth is always afloat and never invented elsewhere.
 */
import { PLACES } from "@/lib/slovenia-places";
import { isSea } from "@/lib/world-sea";
import { STRIDE, WORLD_CELL } from "@/lib/player-state";
import { groundY, waterSurfaceY } from "@/lib/world-terrain";

export const MOORING_PLACE = "koper";
/** The moored vessel is drawn only this close: it is a full drydock model. */
export const MOORING_SIGHT = WORLD_CELL * 14;

/** Least water under the keel: the coarse coast leaves some "sea" cells awash on the shore. */
export const MOORING_DEPTH = STRIDE * 0.5;

export type Mooring = { x: number; z: number; yaw: number };

/** Open water all around a point, so a hull of this half-length never sits on the quay. */
function afloat(x: number, z: number, clear: number) {
  const wet = (px: number, pz: number) => isSea(px, pz) && waterSurfaceY(px, pz) - groundY(px, pz) >= MOORING_DEPTH;
  if (!wet(x, z)) return false;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    if (!wet(x + Math.cos(a) * clear, z + Math.sin(a) * clear)) return false;
  }
  return true;
}

/** Nearest berth to Koper with `clear` world units of water around it, bow facing away from town. */
export function mooringSpot(clear: number): Mooring | null {
  const port = PLACES.find((p) => p.id === MOORING_PLACE);
  if (!port) return null;
  const step = WORLD_CELL * 0.25;
  for (let ring = 1; ring <= 80; ring++) {
    const r = ring * step;
    const n = Math.max(12, ring * 6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = port.x + Math.cos(a) * r;
      const z = port.z + Math.sin(a) * r;
      // Rides face +z at yaw 0.
      if (afloat(x, z, clear)) return { x, z, yaw: Math.atan2(x - port.x, z - port.z) };
    }
  }
  return null;
}

/** Moored only while the vessel is not the ride in use or left parked somewhere. */
export function showsMoored(rideIsShipyard: boolean, driving: boolean, parked: boolean) {
  return !(rideIsShipyard && (driving || parked));
}
