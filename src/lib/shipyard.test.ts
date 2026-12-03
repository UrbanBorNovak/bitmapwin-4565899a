import { describe, expect, it } from "vitest";
import { ARCHETYPES, blueprintJson, hullFromHeight, hydrostatics, normalizeHull, parseBlueprint } from "./shipyard";

const box = { ...ARCHETYPES[0]!, loa: 100, beam: 10, depth: 8, draft: 5, cb: 0.7, keel: "flat" as const };

describe("shipyard", () => {
  it("displacement = Vessel.js volume × 1.025", () => {
    const hs = hydrostatics(box);
    expect(hs.displacement).toBeCloseTo(hs.volume * 1.025, 6);
    expect(hs.volume).toBeGreaterThan(100 * 10 * 5 * 0.55);
    expect(hs.volume).toBeLessThan(100 * 10 * 5 * 0.85);
  });
  it("lines are fitted to the requested block coefficient", () => {
    expect(Math.abs(hydrostatics(box).cb - 0.7)).toBeLessThan(0.05);
    expect(hydrostatics({ ...box, cb: 0.5 }).cb).toBeLessThan(hydrostatics(box).cb);
  });
  it("a high centre of gravity makes the hull unstable", () => {
    expect(hydrostatics({ ...box, kgRatio: 0.9, beam: 4 }).rating).toBe("unstable");
  });
  it("draft never exceeds the deck", () => {
    expect(normalizeHull({ ...box, draft: 20 }).draft).toBeLessThan(8);
  });
  it("same block height gives the same hull", () => {
    expect(hullFromHeight(840000)).toEqual(hullFromHeight(840000));
    expect(hullFromHeight(840000)).not.toEqual(hullFromHeight(840001));
  });
  it("blueprint JSON round-trips", () => {
    const h = hullFromHeight(715093);
    const back = parseBlueprint(JSON.stringify(blueprintJson(h)));
    expect(back?.seed).toBe(715093);
    expect(back?.loa).toBeCloseTo(h.loa, 1);
    expect(parseBlueprint('{"p":"other"}')).toBeNull();
  });
  it("vessel type survives export and import", () => {
    const jet = ARCHETYPES.find((a) => a.type === "pwc")!;
    expect(normalizeHull(jet).loa).toBeCloseTo(3.3, 5);
    expect(parseBlueprint(JSON.stringify(blueprintJson(jet)))?.type).toBe("pwc");
  });
});
