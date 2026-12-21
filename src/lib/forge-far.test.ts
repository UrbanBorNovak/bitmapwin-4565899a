import { describe, expect, it } from "vitest";
import { farBuildsNear, FAR_BUILD_REACH } from "./forge-far";
import { mergeSurfaceMeshes } from "./voxel-mesh-merge";
import { meshVoxelChunks } from "./voxel-mesh";
import { WORLD_CELL, cellX, cellZ } from "./player-state";

const at = (h: number) => [cellX(h % 1000), cellZ(Math.floor(h / 1000))] as const;

describe("builds seen from afar", () => {
  it("picks builds within reach, nearest first, and ignores the rest of the world", () => {
    const [x, z] = at(417155);
    expect(farBuildsNear([208, 413138, 417155, 819245, 417155], x, z)).toEqual([417155, 413138]);
  });
  it("reaches at least 100 BITMAPs and stops at the reach", () => {
    const [x, z] = at(500500);
    expect(FAR_BUILD_REACH / WORLD_CELL).toBeGreaterThanOrEqual(100);
    expect(farBuildsNear([500600], x, z)).toEqual([500600]);
    expect(farBuildsNear([500700], x, z)).toEqual([]);
  });
  it("caps how many are drawn and skips impossible heights", () => {
    const [x, z] = at(500500);
    expect(farBuildsNear([500501, 500502, 500503, -1, 1.5, 2_000_000], x, z, 110, 2)).toEqual([500501, 500502]);
  });
});

describe("merged build surfaces", () => {
  const palette = { stone: [1, 0, 0] as [number, number, number], gold: [1, 1, 0] as [number, number, number] };
  const blocks = [{ dx: 0, dy: 0, dz: 0, k: "stone" }, { dx: 40, dy: 0, dz: 0, k: "stone" }, { dx: 40, dy: 40, dz: 40, k: "gold" }];
  const chunks = [...meshVoxelChunks(blocks, 64, palette)].flatMap((c) => c.meshes);
  const triangles = (m: { indices: Uint32Array }[]) => m.reduce((n, s) => n + s.indices.length / 3, 0);

  it("keeps every triangle with one mesh per material", () => {
    const merged = mergeSurfaceMeshes(chunks);
    expect(chunks.length).toBeGreaterThan(2);
    expect(merged.map((m) => m.material)).toEqual(["solid", "gold"]);
    expect(triangles(merged)).toBe(triangles(chunks));
    for (const m of merged) expect(Math.max(...m.indices)).toBe(m.positions.length / 3 - 1);
  });
  it("folds a far build into a single mesh", () => {
    const merged = mergeSurfaceMeshes(chunks, true);
    expect(merged).toHaveLength(1);
    expect(triangles(merged)).toBe(36);
  });
});
