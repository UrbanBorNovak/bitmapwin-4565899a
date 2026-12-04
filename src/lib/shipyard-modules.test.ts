import { describe, expect, it } from "vitest";
import { ARCHETYPES, blueprintJson, hydrostatics, parseBlueprint } from "./shipyard";
import { FLEET_SECTIONS, equipmentMount, moduleHardware, normalizeModules } from "./shipyard-modules";
import { estimateUsv, systemsForHull } from "./shipyard-usv-config";

describe("modular fleet", () => {
  it("keeps automatic sensors and solar packages separate from both equipment bays", () => {
    for (const section of ["bow", "mission"] as const) {
      const systems = equipmentMount(section, 0, "systems");
      for (const slot of [0, 1]) {
        const bay = equipmentMount(section, slot);
        expect(systems.station - systems.lengthFraction / 2).toBeGreaterThan(bay.station + bay.lengthFraction / 2);
      }
    }
    expect(equipmentMount("bow", 0, "systems").station).toBe(0.94);
    expect(equipmentMount("mission", 0, "systems").station).toBe(0.64);
  });
  it.each(ARCHETYPES)("splits $name into exactly Bow, Midship and Stern spanning its full length", (hull) => {
    expect(FLEET_SECTIONS.map((s) => s.id)).toEqual(["stern", "mission", "bow"]);
    expect(FLEET_SECTIONS.map((s) => [s.from, s.to])).toEqual([[0, 0.28], [0.28, 0.72], [0.72, 1]]);
    expect(FLEET_SECTIONS.reduce((sum, s) => sum + (s.to - s.from) * hull.loa, 0)).toBeCloseTo(hull.loa);
  });
  it.each(ARCHETYPES)("round-trips $name equipment bays and propulsion", (hull) => {
    const modules = normalizeModules({ bow: { roleOutfit: false, slots: ["radar", "sensors"] }, mission: { slots: ["lab", "solar"] }, stern: { slots: ["winch", "battery"] } });
    const usv = { ...systemsForHull(hull), propulsion: "waterjets" as const, prices: { "bay-bow-a-radar": 150 } };
    const back = parseBlueprint(JSON.stringify(blueprintJson({ ...hull, modules, usv })));
    expect(back?.modules).toEqual(modules);
    expect(back?.usv).toEqual(usv);
    expect(back?.type).toBe(hull.type);
  });
  it("keeps removable outfitting and equipment selection out of hull hydrostatics", () => {
    const hull = ARCHETYPES.find((h) => h.type === "merchant");
    if (!hull) throw new Error("Missing merchant");
    expect(hydrostatics({ ...hull, modules: normalizeModules({ mission: { roleOutfit: false, slots: ["cargo", "crane"] } }) })).toEqual(hydrostatics(hull));
  });
  it("counts selected bays once, leaves empty bays unpriced and uses per-bay prices", () => {
    const modules = normalizeModules({ mission: { slots: ["crane", "crane"] } });
    const rows = moduleHardware(modules, { "bay-mission-a-crane": 100, "bay-mission-b-crane": 200 });
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.totalUsd)).toEqual([100, 200]);
    const hull = ARCHETYPES.find((h) => h.type === "fishing");
    if (!hull) throw new Error("Missing fishing vessel");
    const c = { ...systemsForHull(hull), prices: { "bay-mission-a-crane": 100, "bay-mission-b-crane": 200 } };
    expect(estimateUsv(c, { ...hull, modules }, 10, 5).hardwareUsd).toBe(300);
    expect(moduleHardware(normalizeModules(null), {})).toEqual([]);
    expect(moduleHardware(modules, {}).every((r) => r.totalUsd === null)).toBe(true);
  });
  it("rejects invalid, incompatible and excess bay selections", () => {
    expect(normalizeModules({ bow: { slots: ["cargo", "__proto__", "radar"] }, stern: { slots: ["lab", "winch"] } }).bow.slots).toEqual(["none", "none"]);
    expect(normalizeModules({ stern: { slots: ["lab", "winch"] } }).stern.slots).toEqual(["none", "winch"]);
  });
  it("opens older nonmodular blueprints with intact archetype outfits and role-specific propulsion", () => {
    const legacy = parseBlueprint('{"p":"bw-vessel-1","type":"pwc","hull":{"loa":3.3,"beam":1.2}}');
    if (!legacy) throw new Error("Legacy blueprint refused");
    expect(systemsForHull(legacy).propulsion).toBe("waterjets");
    expect(normalizeModules(legacy.modules).bow.roleOutfit).toBe(true);
    expect(systemsForHull({ type: "merchant" }).propulsion).toBe("shaft");
    expect(systemsForHull({ type: "usv" }).propulsion).toBe("pods");
  });
});