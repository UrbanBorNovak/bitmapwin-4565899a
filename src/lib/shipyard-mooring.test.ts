import { describe, expect, it } from "vitest";
import { PLACES } from "./slovenia-places";
import { WORLD_CELL } from "./player-state";
import { isSea } from "./world-sea";
import { MOORING_DEPTH, MOORING_SIGHT, mooringSpot, showsMoored } from "./shipyard-mooring";
import { groundY, waterSurfaceY } from "./world-terrain";

describe("shipyard mooring", () => {
  it("berths the vessel afloat just off Koper", () => {
    const koper = PLACES.find((p) => p.id === "koper")!;
    const clear = WORLD_CELL * 0.4;
    const spot = mooringSpot(clear)!;
    expect(spot).not.toBeNull();
    expect(isSea(spot.x, spot.z)).toBe(true);
    expect(waterSurfaceY(spot.x, spot.z) - groundY(spot.x, spot.z)).toBeGreaterThanOrEqual(MOORING_DEPTH);
    expect(isSea(spot.x + clear, spot.z)).toBe(true);
    expect(isSea(spot.x, spot.z - clear)).toBe(true);
    expect(Math.hypot(spot.x - koper.x, spot.z - koper.z)).toBeLessThan(MOORING_SIGHT);
  });
  it("is moored only when the vessel is not out being sailed or parked", () => {
    expect(showsMoored(false, false, false)).toBe(true);
    expect(showsMoored(false, true, true)).toBe(true);
    expect(showsMoored(true, true, false)).toBe(false);
    expect(showsMoored(true, false, true)).toBe(false);
    expect(showsMoored(true, false, false)).toBe(true);
  });
});
