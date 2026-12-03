import { describe, expect, it } from "vitest";
import { ARCHETYPES, hydrostatics } from "@/lib/shipyard";
import { gzCurve, powerAt, rollPeriod } from "@/lib/shipyard-performance";

const galleon = ARCHETYPES[2]!;

describe("shipyard performance", () => {
  it("GZ curve starts at zero and its slope at origin equals GM", () => {
    const hs = hydrostatics(galleon);
    const s = gzCurve(galleon, hs);
    expect(s.curve[0]!.gz).toBe(0);
    expect(s.curve[1]!.gz / (Math.PI / 180)).toBeCloseTo(hs.gm, 1);
  });
  it("negative GM vanishes at 0° and fails the GM criterion", () => {
    const h = { ...galleon, kgRatio: 0.9 };
    const hs = hydrostatics(h);
    if (hs.gm > 0) return;
    const s = gzCurve(h, hs);
    expect(s.vanishingDeg).toBe(0);
    expect(s.criteria.find((c) => c.label === "Initial GM")!.pass).toBe(false);
  });
  it("resistance and power grow with speed", () => {
    const hs = hydrostatics(galleon);
    const a = powerAt(galleon, hs, 6), b = powerAt(galleon, hs, 12);
    expect(b.rt).toBeGreaterThan(a.rt);
    expect(b.pb).toBeGreaterThan(a.pb * 4);
  });
  it("roll period is undefined without positive GM", () => {
    const hs = { ...hydrostatics(galleon), gm: -0.1 };
    expect(rollPeriod(galleon, hs)).toBeNull();
  });
});
