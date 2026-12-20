import { describe, expect, it } from "vitest";
import { adriaticDepth, elevationMetres, lonLatToWorld, worldToLonLat } from "./slovenia-relief";
import { MAX_RELIEF, RELIEF_PER_METRE, baseGroundY, groundY, waterSurfaceY } from "./world-terrain";
import { SEAS, isSea } from "./world-sea";
import { WORLD_UNITS } from "./player-state";

const at = (lon: number, lat: number) => {
  const { x, z } = lonLatToWorld(lon, lat);
  return elevationMetres(x, z);
};

describe("Slovenia relief", () => {
  it("stands the real mountains and basins where they are", () => {
    // Triglav massif (2,864 m summit, averaged over the grid).
    expect(at(13.8367, 46.3783)).toBeGreaterThan(1900);
    // Ljubljana basin, about 295 m.
    expect(at(14.5058, 46.0569)).toBeGreaterThan(240);
    expect(at(14.5058, 46.0569)).toBeLessThan(380);
    // Murska Sobota on the Pannonian plain, about 190 m.
    expect(at(16.1664, 46.6625)).toBeLessThan(260);
    // Pohorje above Maribor reaches over 1,300 m.
    expect(at(15.47, 46.5)).toBeGreaterThan(1000);
  });

  it("puts north at the top edge and west at the low-x edge", () => {
    const north = lonLatToWorld(15, 47);
    const south = lonLatToWorld(15, 45.2);
    expect(north.z).toBeLessThan(south.z);
    expect(lonLatToWorld(13.6, 46).x).toBeLessThan(lonLatToWorld(16.4, 46).x);
    const back = worldToLonLat(north.x, north.z);
    expect(back.lon).toBeCloseTo(15, 6);
    expect(back.lat).toBeCloseTo(47, 6);
  });

  it("treats the Adriatic as sea and the land beside it as dry", () => {
    const gulf = lonLatToWorld(13.45, 45.6); // Gulf of Trieste
    expect(adriaticDepth(gulf.x, gulf.z)).toBeGreaterThan(0.5);
    expect(isSea(gulf.x, gulf.z)).toBe(true);
    expect(baseGroundY(gulf.x, gulf.z)).toBeLessThan(waterSurfaceY(gulf.x, gulf.z));
    const postojna = lonLatToWorld(14.21, 45.78);
    expect(adriaticDepth(postojna.x, postojna.z)).toBe(0);
  });

  it("keeps every lake level with its own water and inside the height range", () => {
    for (const sea of SEAS) {
      if (sea.z < 0 || sea.z > WORLD_UNITS) continue;
      const water = waterSurfaceY(sea.x, sea.z);
      expect(baseGroundY(sea.x, sea.z)).toBeLessThan(water);
    }
    const peak = lonLatToWorld(13.8367, 46.3783);
    expect(groundY(peak.x, peak.z)).toBeLessThanOrEqual(MAX_RELIEF);
    expect(groundY(peak.x, peak.z)).toBeGreaterThan(1900 * RELIEF_PER_METRE);
  });
});
