import { describe, expect, it } from "vitest";
import { LANDMARK_IDS, landmarkModel } from "./landmark-models";
import { PLACES } from "./slovenia-places";

describe("landmark models", () => {
  it("has a real place behind every model", () => {
    for (const id of LANDMARK_IDS) expect(PLACES.some((place) => place.id === id)).toBe(true);
  });

  it("builds each landmark as one detailed, bounded mesh", () => {
    for (const id of LANDMARK_IDS) {
      const model = landmarkModel(id);
      expect(model.triangles).toBeGreaterThan(300);
      expect(model.triangles).toBeLessThan(6000);
      expect(model.height).toBeGreaterThan(0.6);
      expect(model.height).toBeLessThan(1.3);
      expect(model.reach).toBeLessThan(0.75);
      const position = model.geometry.getAttribute("position");
      for (let i = 0; i < position.count; i++) expect(Number.isFinite(position.getY(i))).toBe(true);
      expect(landmarkModel(id)).toBe(model);
    }
  });

  it("keeps the proportions that make each one recognisable", () => {
    // Piran's campanile is the tallest; the Aljaž Tower is a small turret.
    expect(landmarkModel("piran").height).toBeGreaterThan(landmarkModel("ljubljana").height);
    expect(landmarkModel("triglav").height).toBeLessThan(landmarkModel("bled-island").height + 0.2);
    // Bled's model carries its own island, wider than the church on it.
    expect(landmarkModel("bled-island").reach).toBeGreaterThan(0.44);
  });
});
