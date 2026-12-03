import { describe, expect, it } from "vitest";
import { ARCHETYPES, blueprintJson, hydrostatics, parseBlueprint } from "./shipyard";
import { USV_SECTIONS, usvSectionLengths } from "./shipyard-usv";

const usv = ARCHETYPES.find((h) => h.type === "usv");
if (!usv) throw new Error("USV archetype missing");

describe("modular research vessel", () => {
  it("has exactly three contiguous sections: stern, mission bay and bow", () => {
    expect(USV_SECTIONS.map((s) => s.id)).toEqual(["stern", "mission", "bow"]);
    expect(USV_SECTIONS.map((s) => [s.from, s.to])).toEqual([[0, 0.28], [0.28, 0.72], [0.72, 1]]);
    expect(usvSectionLengths(usv).reduce((sum, s) => sum + s.length, 0)).toBeCloseTo(6, 8);
  });
  it("restores the USV role and its section layout from the downloaded blueprint", () => {
    const back = parseBlueprint(JSON.stringify(blueprintJson(usv)));
    expect(back?.type).toBe("usv");
    if (!back) throw new Error("Blueprint did not parse");
    expect(usvSectionLengths(back).map((s) => s.length)).toEqual(usvSectionLengths(usv).map((s) => s.length));
  });
  it("keeps modular outfitting separate from assembled hydrostatics", () => {
    expect(hydrostatics(usv)).toEqual(hydrostatics({ ...usv, type: "generic" }));
  });
  it("still imports an older blueprint with no vessel role", () => {
    const legacy = blueprintJson({ ...usv, type: "generic" });
    expect(parseBlueprint(JSON.stringify(legacy))?.type).toBe("generic");
  });
});