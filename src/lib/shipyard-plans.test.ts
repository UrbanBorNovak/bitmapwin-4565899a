import { describe, expect, it } from "vitest";
import { ARCHETYPES } from "./shipyard";
import { hullPlans } from "./shipyard-plans";

describe("hullPlans", () => {
  it("never draws wider than the stated beam and fills it at the widest offset", () => {
    for (const h of ARCHETYPES) {
      const p = hullPlans(h);
      const widest = Math.max(...p.offsets.rows.flatMap((r) => r.y), ...p.waterlines.flatMap((w) => w.pts.map((q) => q[1])));
      expect(widest).toBeLessThanOrEqual(h.beam / 2 + 1e-9);
      expect(widest).toBeGreaterThan(h.beam / 2 * 0.95);
    }
  });
  it("keeps plan heights within the keel-to-deck depth and lengths within LOA", () => {
    const h = ARCHETYPES[0]!;
    const p = hullPlans(h);
    for (const [x, z] of p.profile) { expect(x).toBeLessThanOrEqual(h.loa + 1e-9); expect(z).toBeLessThanOrEqual(h.depth + 1e-9); }
  });
});
