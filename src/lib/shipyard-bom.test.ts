import { describe, expect, it } from "vitest";
import { ARCHETYPES, blueprintJson, parseBlueprint } from "./shipyard";
import { normalizeModules } from "./shipyard-modules";
import { PROPULSION, estimateUsv, normalizeUsvConfig, systemsForHull } from "./shipyard-usv-config";
import { vesselBomCsv } from "./shipyard-bom";

const hull = { loa: 6, beam: 2, depth: 1 };
describe("fleet BOM regression", () => {
  it.each([
    { materialUsdKg: 20, machineUsdH: null, expected: 4622.4 },
    { materialUsdKg: null, machineUsdH: 3, expected: 346.68 },
    { materialUsdKg: 20, machineUsdH: 3, expected: 4969.08 },
    { materialUsdKg: null, machineUsdH: null, expected: 0 },
  ])("includes every known printing cost when material=$materialUsdKg and machine=$machineUsdH", (prices) => {
    const c = normalizeUsvConfig({ ...prices, wallMm: 10, allowancePct: 0, throughputKgH: 2 });
    const csv = vesselBomCsv(c, hull, 10, 5);
    const pricedRows = csv.split("\r\n").slice(1).filter((r) => r.startsWith("bow,") || r.startsWith("mission,") || r.startsWith("stern,"));
    const total = pricedRows.reduce((sum, r) => sum + Number(r.split(",")[4] || 0), 0);
    expect(total).toBeCloseTo(prices.expected, 6);
    expect(total).toBeCloseTo(estimateUsv(c, hull, 10, 5).knownUsd, 6);
    const material = pricedRows.filter((r) => r.includes("Printed material"));
    const machine = pricedRows.filter((r) => r.includes("Print machine"));
    expect(material).toHaveLength(3); expect(machine).toHaveLength(3);
    if (prices.materialUsdKg === null) expect(material.every((r) => r.endsWith(","))).toBe(true);
    if (prices.machineUsdH === null) expect(machine.every((r) => r.endsWith(","))).toBe(true);
  });
  it.each(ARCHETYPES)("preserves $name budgets for all propulsion rigs after blueprint reload", (vessel) => {
    const modules = normalizeModules({ mission: { slots: ["cargo", "crane"] } });
    for (const rig of Object.keys(PROPULSION) as (keyof typeof PROPULSION)[]) {
      const usv = normalizeUsvConfig({ ...systemsForHull(vessel), propulsion: rig, materialUsdKg: 20, machineUsdH: null, prices: { [`motor-${rig}`]: 100, "bay-mission-a-cargo": 1200, "bay-mission-b-crane": 300 } });
      const original = { ...vessel, modules, usv };
      const back = parseBlueprint(JSON.stringify(blueprintJson(original)));
      if (!back) throw new Error("Budget blueprint refused");
      expect(systemsForHull(back)).toEqual(usv);
      expect(estimateUsv(usv, back, 10, 5).knownUsd).toBeCloseTo(estimateUsv(usv, original, 10, 5).knownUsd, 6);
      expect(estimateUsv(usv, back, 10, 5).hardwareUsd).toBe(1700);
    }
  });
});