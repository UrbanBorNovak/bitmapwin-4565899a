import { describe, expect, it } from "vitest";
import { adventDay, adventVoxels, BUILD_PLOTS, GUARDIAN_CLEAR, GUARDIAN_PLOTS, LAND_PITCHES, onHeroLand, TREE_CLEAR, TREE_PLOTS } from "./advent-voxels";
import { SLOVENIA_DEPTH, insideSlovenia } from "./slovenia-outline";

type V = { x: number; y: number; z: number; sx: number; sy: number; sz: number };
type Spot = readonly [number, number];
function collect(day: number, t = 3.7, pitch = 8.4, plot = 8) {
  const out: V[] = [];
  adventVoxels((x, y, z, sx, sy, sz) => out.push({ x, y, z, sx, sy, sz }), day, t, pitch, plot);
  return out;
}
const snowflake = (v: V) => v.sx === 0.2 && v.sy === 0.2;
const corners = (v: V): Spot[] => [-1, 1].flatMap((a) => [-1, 1].map((b) => [v.x + (a * v.sx) / 2, v.z + (b * v.sz) / 2] as const));

describe("slovenia outline", () => {
  it("is wider than tall and holds Ljubljana but not Trieste or Zagreb", () => {
    expect(SLOVENIA_DEPTH).toBeGreaterThan(0.6);
    expect(SLOVENIA_DEPTH).toBeLessThan(0.72);
    expect(insideSlovenia(0, 0)).toBe(true); // the middle of the country
    expect(insideSlovenia(-0.49, 0.3)).toBe(false); // Gulf of Trieste
    expect(insideSlovenia(0.45, 0.3)).toBe(false); // Croatia, south-east of the border
    expect(insideSlovenia(0.4, -0.3)).toBe(true); // Prekmurje arm in the north-east
  });
});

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

  it("puts every build, Guardian and tree inside Slovenia's border without overlap", () => {
    const half = 0.5; // a build fills at most one whole plot step
    for (const b of BUILD_PLOTS) for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) expect(onHeroLand(b[0] + a * half, b[1] + c * half)).toBe(true);
    const rings: { p: Spot; r: number }[] = [...TREE_PLOTS.map((p) => ({ p, r: TREE_CLEAR })), ...GUARDIAN_PLOTS.map((p) => ({ p, r: GUARDIAN_CLEAR }))];
    for (const { p, r } of rings) {
      for (let i = 0; i < 24; i++) expect(onHeroLand(p[0] + Math.cos((i / 12) * Math.PI) * r, p[1] + Math.sin((i / 12) * Math.PI) * r)).toBe(true);
      for (const b of BUILD_PLOTS) expect(Math.hypot(Math.max(Math.abs(p[0] - b[0]) - half, 0), Math.max(Math.abs(p[1] - b[1]) - half, 0))).toBeGreaterThanOrEqual(r);
    }
    rings.forEach((a, i) => rings.slice(0, i).forEach((b) => expect(Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1])).toBeGreaterThanOrEqual(a.r + b.r)));
    BUILD_PLOTS.forEach((a, i) => BUILD_PLOTS.slice(0, i).forEach((b) => expect(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))).toBeGreaterThanOrEqual(1)));
    expect(new Set(GUARDIAN_PLOTS.map((g) => `${Math.round(g[0])}:${Math.round(g[1])}`)).size).toBe(GUARDIAN_PLOTS.length); // each Guardian stands on its own BITMAP
    expect(LAND_PITCHES).toBeGreaterThan(5);
  });

  it("keeps every grounded prop inside the border, off builds and inside a tree's or Guardian's clear ground", () => {
    for (const [pitch, plot] of [[8.4, 8], [7, 6.6]] as const) for (const day of [4, 8, 12, 15, 19, 23, 24, 31]) for (const t of [0, 1.3, 9.9]) {
      for (const v of collect(day, t, pitch, plot)) {
        if (snowflake(v) || v.y > 8) continue; // falling snow and the sky flight
        for (const [x, z] of corners(v)) {
          expect(onHeroLand(x / pitch, z / pitch)).toBe(true);
          expect(BUILD_PLOTS.some((b) => Math.abs(x - b[0] * pitch) < plot / 2 && Math.abs(z - b[1] * pitch) < plot / 2)).toBe(false);
          const near = (spots: readonly Spot[], r: number) => spots.some((p) => Math.hypot(x - p[0] * pitch, z - p[1] * pitch) <= r * pitch + 1e-6);
          if (v.sy > 0.2) expect(near(TREE_PLOTS, TREE_CLEAR)).toBe(true); // only flat snow shares a Guardian's ground
          else expect(near(TREE_PLOTS, TREE_CLEAR) || near(GUARDIAN_PLOTS, GUARDIAN_CLEAR)).toBe(true);
        }
      }
    }
  });
});
