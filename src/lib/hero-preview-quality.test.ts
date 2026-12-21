import { describe, expect, it } from "vitest";
import { HERO_DPR_FLOOR, HERO_MAX_STEPS, heroDpr, heroPreviewQuality, heroRunsLate } from "./hero-preview-quality";

const light = heroPreviewQuality(true), full = heroPreviewQuality(false);

describe("hero preview quality", () => {
  it("gives slower devices less to draw at a calmer pace", () => {
    expect(light.fps).toBe(30);
    expect(full.fps).toBe(60);
    expect(light.gridCols).toBeLessThan(full.gridCols);
    expect(light.landCells).toBeLessThan(full.landCells);
    expect(light.pixelBudget).toBeLessThan(full.pixelBudget);
  });

  it("stays sharp on a small phone canvas and within budget on a large one", () => {
    expect(heroDpr(360, 165, 3, light)).toBe(2); // phone: the cap, not the budget, limits it
    const big = heroDpr(1400, 700, 2, full);
    expect(big).toBeLessThan(2);
    expect(1400 * 700 * big * big).toBeLessThanOrEqual(full.pixelBudget * 1.02);
    expect(heroDpr(1400, 700, 2, light)).toBe(1); // a slow device with a big canvas starts at plain density
    expect(heroDpr(360, 165, 1, light)).toBe(1); // never above the screen's own density
  });

  it("gives sharpness back step by step and never below the floor", () => {
    expect(heroDpr(360, 165, 3, light, 1)).toBe(1.75);
    expect(heroDpr(360, 165, 3, light, HERO_MAX_STEPS)).toBe(HERO_DPR_FLOOR);
    expect(heroDpr(360, 165, 3, light, 40)).toBe(HERO_DPR_FLOOR);
  });

  it("calls frames late only under 70% of the device's pace", () => {
    expect(heroRunsLate(20, light)).toBe(true);
    expect(heroRunsLate(22, light)).toBe(false);
    expect(heroRunsLate(41, full)).toBe(true);
    expect(heroRunsLate(43, full)).toBe(false);
  });
});
