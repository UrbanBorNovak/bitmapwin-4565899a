import { describe, expect, it } from "vitest";
import { ARCHETYPES, blueprintJson, parseBlueprint } from "./shipyard";
import { missionBudget, normalizeMission } from "./shipyard-mission";

describe("mission package", () => {
  it("totals only entered figures and counts blanks", () => {
    const b = missionBudget(normalizeMission({ sensors: { ctd: { massKg: 2, powerW: 3, kbps: 1 }, lidar: { massKg: null, powerW: 10, kbps: null } }, uplinks: { iridium: { massKg: 1, kbps: 0.5 } }, payloadCapacityKg: 10 }));
    expect(b.massKg).toBe(3); expect(b.massMissing).toBe(1);
    expect(b.payloadMarginKg).toBe(7);
    expect(b.linkFits).toBe(false);
  });
  it("rejects unknown sensors and negative numbers", () => {
    const m = normalizeMission({ sensors: { laser: {}, ph: { massKg: -4 } }, profile: "x" });
    expect(Object.keys(m.sensors)).toEqual(["ph"]); expect(m.sensors.ph?.massKg).toBeNull(); expect(m.profile).toBe("survey");
  });
  it("round-trips through BW-VESSEL-1", () => {
    const hull = { ...ARCHETYPES[0]!, mission: normalizeMission({ profile: "patrol", sensors: { thermal: { massKg: 1.5, powerW: 4, kbps: 200 } }, uplinks: { leo: { kbps: 5000 } }, payloadCapacityKg: 40 }) };
    const back = parseBlueprint(JSON.stringify(blueprintJson(hull)));
    expect(back?.mission).toEqual(hull.mission);
  });
});
