import { describe, expect, it } from "vitest";
import { cruiseBoatMount, cruisePool, cruiseRoof, cruiseSlideLayout } from "./cruise-fit";
import { deckhouseTier, sheer, type Frame } from "./ship-frame";

const f: Frame = { L: 30, B: 3.72, D: 2.276, T: 0.879, s: 30 / 290, hb: u => 1 - Math.abs(u - 0.5) * 0.6 };
const h = { type: "cruise", decks: 5, bridgeAt: 0.55, masts: 0, cb: 0.68 };
describe("cruise amenity grounding", () => {
  it("routes the slide exit into pool water, not the roof", () => {
    const roof = cruiseRoof(f, h), p = cruisePool(roof), slide = cruiseSlideLayout(roof);
    const exit = slide.points.at(-1);
    if (!exit) throw new Error("Missing slide exit");
    expect(exit[1] - slide.radius).toBeCloseTo(p.water, 10);
    expect(exit[1] - slide.radius).toBeGreaterThan(p.bottom);
    expect(Math.abs(exit[0] - p.x) + slide.radius).toBeLessThan(p.length / 2 - p.wall);
    expect(Math.abs(exit[2] - p.z) + slide.radius).toBeLessThan(p.width / 2 - p.wall);
  });
  it("keeps the raised pool inside the roof with its floor above cabins", () => {
    const roof = cruiseRoof(f, h), p = cruisePool(roof);
    expect(p.floor - p.bottom / 2).toBe(0);
    expect(p.water).toBeGreaterThan(p.bottom);
    expect(p.rim).toBeGreaterThan(p.water);
    expect(Math.abs(p.x) + p.length / 2 + p.wall).toBeLessThan(roof.length / 2);
    expect(p.width + p.wall).toBeLessThan(roof.width);
  });
  it("seats the slide on the actual top-tier roof", () => {
    const roof = cruiseRoof(f, h);
    expect(roof.width).toBe(deckhouseTier(f, h, 4).width);
    expect(roof.length).toBeCloseTo(9.672, 5);
    expect(roof.y).toBeCloseTo(f.D + sheer(0.55, f.D) + 5 * roof.t, 10);
  });
  it("connects every boat cradle to its deck-mounted davit without burying boats in the house", () => {
    const house = deckhouseTier(f, h, 1);
    for (const side of [-1, 1]) for (let i = 0; i < 8; i++) {
      const u = h.bridgeAt - 0.24 + i * 0.065;
      const p = cruiseBoatMount(f, h, u, side);
      expect(p.y).toBe(f.D + sheer(u, f.D));
      expect(Math.abs(p.z) - p.radius * 0.55).toBeGreaterThan(house.width / 2);
      expect(p.cradleY).toBe(p.centreY - p.radius);
      expect(p.boomY).toBeGreaterThan(p.centreY + p.radius);
      expect(Math.abs(p.inboard)).toBeLessThan(Math.abs(p.z));
    }
  });
});