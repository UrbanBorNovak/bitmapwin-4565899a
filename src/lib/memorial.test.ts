import { describe, expect, it } from "vitest";
import { MEMORIAL, memorialPortraitUrl, memorialSpot, readMemorialStatus } from "./memorial";
import { LANDMARKS, landmarkSolids } from "./world-landmarks";
import { WORLD_CELL } from "./player-state";

describe("Milica Tešić memorial", () => {
  it("shows the portrait only after the inscription is confirmed", () => {
    expect(memorialPortraitUrl(readMemorialStatus({ confirmed: false }))).toBeNull();
    expect(memorialPortraitUrl(readMemorialStatus(null))).toBeNull();
    expect(memorialPortraitUrl(readMemorialStatus({ confirmed: true }))).toBeNull();
    const mined = readMemorialStatus({ confirmed: true, block_height: 980_500, block_time: 1_800_000_000 });
    expect(mined).toEqual({ state: "confirmed", blockHeight: 980_500, minedAt: 1_800_000_000 });
    expect(memorialPortraitUrl(mined)).toBe(`/api/public/inscription/${MEMORIAL.inscription}`);
  });

  it("stands clear of every permanent landmark", () => {
    const spot = memorialSpot();
    for (const solid of LANDMARKS.flatMap(landmarkSolids)) {
      const gap = Math.hypot(solid.x - spot.x, solid.z - spot.z) - solid.radius - MEMORIAL.radius * WORLD_CELL;
      expect(gap, solid.key).toBeGreaterThan(WORLD_CELL);
    }
  });
});
