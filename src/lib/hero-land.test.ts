import { describe, expect, it } from "vitest";
import { BUILD_PLOTS, GUARDIAN_PLOTS, LAND_PITCHES, TREE_PLOTS } from "./advent-voxels";
import { BUILD_TERRACE, heroMetres, heroRise } from "./hero-land";
import { outlinePoint } from "./slovenia-outline";

const at = (lon: number, lat: number) => {
  const [x, z] = outlinePoint(lon, lat);
  return heroMetres(x * LAND_PITCHES, z * LAND_PITCHES);
};

describe("hero land relief", () => {
  it("carries Slovenia's real heights: Alps high, basin and plain low", () => {
    expect(at(13.837, 46.378)).toBeGreaterThan(2000); // Triglav
    const ljubljana = at(14.506, 46.051);
    expect(ljubljana).toBeGreaterThan(250);
    expect(ljubljana).toBeLessThan(450);
    expect(at(16.166, 46.662)).toBeLessThan(260); // Murska Sobota
  });

  it("keeps the ground level under every build, Guardian and tree", () => {
    for (const p of BUILD_PLOTS) {
      const h = heroRise(p[0], p[1]);
      for (const a of [-1, 1]) for (const c of [-1, 1]) expect(heroRise(p[0] + a * BUILD_TERRACE * 0.99, p[1] + c * BUILD_TERRACE * 0.99)).toBe(h);
    }
    for (const p of [...GUARDIAN_PLOTS, ...TREE_PLOTS]) {
      const h = heroRise(p[0], p[1]);
      for (const a of [-0.3, 0.3]) expect(heroRise(p[0] + a, p[1])).toBe(h);
    }
  });
});
