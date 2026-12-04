import { describe, expect, it } from "vitest";
import { FLEET_SECTIONS } from "@/lib/shipyard-modules";
import { sectionJointGeometry } from "./ModularKit";
import { sheer, type Frame } from "./ship-frame";

describe("modular section geometry", () => {
  it("rebuilds section outlines for the current hull instead of retaining the previous vessel's dimensions", () => {
    const section = FLEET_SECTIONS[1];
    if (!section) throw new Error("Missing midship section");
    const previous: Frame = { L: 30, B: 10.9, D: 6.82, T: 2.27, s: 9.09, hb: (_u, z) => z };
    const current: Frame = { L: 30, B: 9, D: 4.25, T: 2, s: 5, hb: (_u, z) => z };
    const old = sectionJointGeometry(previous, section);
    const fresh = sectionJointGeometry(current, section);
    expect(fresh).toHaveLength(2);
    for (const j of fresh) {
      j.outline.computeBoundingBox();
      const bounds = j.outline.boundingBox;
      if (!bounds) throw new Error("Outline has no bounds");
      expect(bounds.max.y).toBeCloseTo(4.25 + sheer(j.u, 4.25), 5);
      expect(bounds.max.z).toBeCloseTo(4.5, 5);
      expect(bounds.min.z).toBeCloseTo(-4.5, 5);
      expect(bounds.min.x).toBeCloseTo((j.u - 0.5) * 30, 5);
      expect(bounds.max.x).toBeCloseTo((j.u - 0.5) * 30, 5);
    }
    const oldFirst = old[0], newFirst = fresh[0];
    if (!oldFirst || !newFirst) throw new Error("Missing section outlines");
    expect(newFirst.outline).not.toBe(oldFirst.outline);
    expect(Array.from(newFirst.outline.getAttribute("position").array)).not.toEqual(Array.from(oldFirst.outline.getAttribute("position").array));
    for (const j of [...old, ...fresh]) j.outline.dispose();
  });
});