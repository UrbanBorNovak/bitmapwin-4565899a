import { describe, expect, it } from "vitest";
import { ARCHETYPES, blueprintJson, parseBlueprint, hydrostatics } from "./shipyard";
import { DEFAULT_USV_CONFIG, estimateUsv, normalizeUsvConfig, usvHardware } from "./shipyard-usv-config";

const hull = ARCHETYPES.find((h) => h.type === "usv");
if (!hull) throw new Error("Missing USV");
const cfg = normalizeUsvConfig(DEFAULT_USV_CONFIG);
describe("USV systems planning", () => {
  it("keeps unknown prices out of a total rather than inventing supplier quotes", () => {
    const e = estimateUsv(cfg, hull, 10, 5);
    expect(e.knownUsd).toBe(0);
    expect(e.missing).toBe(11);
    expect(e.materialUsd).toBeNull();
  });
  it("multiplies each part's entered price by its actual quantity", () => {
    const c = { ...cfg, prices: { "motor-pods": 300, esc: 50, seals: 25 } };
    expect(usvHardware(c).find((r) => r.id === "motor-pods")?.totalUsd).toBe(600);
    expect(estimateUsv(c, hull, 10, 5).hardwareUsd).toBe(750);
  });
  it("computes material, machine time and total from the same explicit assumptions", () => {
    const c = { ...cfg, wallMm: 10, allowancePct: 0, throughputKgH: 2, materialUsdKg: 20, machineUsdH: 3 };
    const e = estimateUsv(c, { loa: 6, beam: 2, depth: 1 }, 10, 5);
    expect(e.surface).toBeCloseTo(21.6);
    expect(e.massKg).toBeCloseTo(231.12);
    expect(e.hours).toBeCloseTo(115.56);
    expect(e.knownUsd).toBeCloseTo(4969.08);
  });
  it("budgets twin motor demand and 80 percent usable battery without inventing solar input", () => {
    const c = { ...cfg, batteryKwh: 10, motorKw: 2, dutyPct: 50, hotelW: 500 };
    expect(estimateUsv(c, hull, 10, 5).enduranceH).toBeCloseTo(3.2);
    expect(estimateUsv({ ...c, propulsion: "solar" }, hull, 10, 5).enduranceH).toBeCloseTo(3.2);
  });
  it("adds AI equipment only when selected and includes cooperative communications separately", () => {
    expect(usvHardware(cfg).some((r) => r.id === "compute")).toBe(false);
    expect(usvHardware({ ...cfg, autonomy: "perception" }).find((r) => r.id === "camera")?.qty).toBe(2);
    expect(usvHardware({ ...cfg, autonomy: "cooperative" }).some((r) => r.id === "mesh")).toBe(true);
    expect(usvHardware({ ...cfg, propulsion: "solar" }).some((r) => r.id === "solar")).toBe(true);
  });
  it("round-trips every systems input and prices through BW-VESSEL-1", () => {
    const c = { ...cfg, propulsion: "waterjets" as const, autonomy: "perception" as const, material: "petg" as const, wallMm: 8,
      allowancePct: 30, throughputKgH: 0.5, materialUsdKg: 22, machineUsdH: 4, batteryKwh: 12, motorKw: 3, dutyPct: 60, hotelW: 150, prices: { "motor-waterjets": 600 } };
    expect(parseBlueprint(JSON.stringify(blueprintJson({ ...hull, usv: c })))?.usv).toEqual(c);
  });
  it("imports legacy USVs without settings and never trusts stored estimates", () => {
    const b = blueprintJson(hull);
    const { usv: _u, usv_estimates: _e, ...legacy } = b;
    expect(parseBlueprint(JSON.stringify({ ...legacy, usv_estimates: { knownUsd: 1 } }))?.usv).toEqual(cfg);
  });
  it("does not change reference hydrostatics when propulsion or AI equipment changes", () => {
    expect(hydrostatics({ ...hull, usv: { ...cfg, propulsion: "nozzles", autonomy: "cooperative" } })).toEqual(hydrostatics(hull));
  });
  it("rejects invalid choices and nonfinite or negative prices", () => {
    const c = normalizeUsvConfig({ propulsion: "__proto__", wallMm: -5, throughputKgH: 0, prices: { esc: -3, battery: Infinity, gnss: 0 }, materialUsdKg: -5 });
    expect(c.propulsion).toBe("pods"); expect(c.wallMm).toBe(1); expect(c.throughputKgH).toBe(0.01);
    expect(c.prices).toEqual({ gnss: 0 }); expect(c.materialUsdKg).toBeNull();
  });
});