import { describe, expect, it } from "vitest";
import { adventDay, adventVoxels, BUILD_PLOTS, GUARDIAN_PLOTS, TREE_PLOTS } from "./advent-voxels";

const PITCH = 8.4, PLOT = 8;
type V = { x: number; y: number; z: number; sx: number; sy: number; sz: number };
function collect(day: number, t = 3.7) {
  const out: V[] = [];
  adventVoxels((x, y, z, sx, sy, sz) => out.push({ x, y, z, sx, sy, sz }), day, t, PITCH, PLOT);
  return out;
}
const snowflake = (v: V) => v.sx === 0.2 && v.sy === 0.2;
const inPlot = (v: V, p: readonly [number, number], pad = 0) =>
  Math.abs(v.x - p[0] * PITCH) < PLOT / 2 + pad && Math.abs(v.z - p[1] * PITCH) < PLOT / 2 + pad;

describe("homepage advent scene", () => {
  it("follows the Guardian calendar: December only, one more thing by UTC day", () => {
    expect(adventDay(new Date(Date.UTC(2026, 10, 30)))).toBe(0);
    expect(adventDay(new Date(Date.UTC(2026, 11, 15, 23, 59)))).toBe(15);
    expect(adventDay(new Date(Date.UTC(2026, 5, 1)), "?advent=24")).toBe(24);
    expect(collect(0)).toHaveLength(0);
    const flying = (d: number) => collect(d).filter((v) => !snowflake(v) && v.y > 8).length;
    expect(flying(20)).toBe(0);
    expect(flying(21)).toBeGreaterThan(0);
    expect(flying(24)).toBeGreaterThan(flying(21));
    expect(collect(8).length).toBeLessThan(collect(12).length);
  });

  it("keeps every grounded prop on a free plot, off builds and Guardians' feet", () => {
    for (const day of [4, 8, 12, 15, 19, 23, 24, 31]) for (const t of [0, 1.3, 9.9]) {
      for (const v of collect(day, t)) {
        if (snowflake(v) || v.y > 8) continue; // falling snow and the sky flight
        expect(BUILD_PLOTS.some((p) => inPlot(v, p, Math.max(v.sx, v.sz) / 2))).toBe(false);
        const edge = Math.max(Math.abs(((v.x / PITCH) - Math.round(v.x / PITCH)) * PITCH) + v.sx / 2, Math.abs(((v.z / PITCH) - Math.round(v.z / PITCH)) * PITCH) + v.sz / 2);
        expect(edge).toBeLessThanOrEqual(PLOT / 2 + 1e-6); // never over the gap between plots
        if (v.sy > 0.2) expect(TREE_PLOTS.some((p) => inPlot(v, p))).toBe(true); // only flat snow shares a Guardian plot
      }
    }
    expect(GUARDIAN_PLOTS.every((g) => !BUILD_PLOTS.some((b) => b[0] === g[0] && b[1] === g[1]) && !TREE_PLOTS.some((b) => b[0] === g[0] && b[1] === g[1]))).toBe(true);
  });
});
