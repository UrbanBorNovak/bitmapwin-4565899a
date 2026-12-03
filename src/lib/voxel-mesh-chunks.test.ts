import { describe, expect, it } from "vitest";
import { meshVoxels, meshVoxelChunks } from "./voxel-mesh";
import type { MeshBlock, MeshResult } from "./voxel-mesh";

function areas(results: MeshResult[]) {
  const totals: Record<string, number> = {};
  for (const result of results) for (const mesh of result.meshes) {
    for (let i = 0; i < mesh.positions.length; i += 12) {
      const p = mesh.positions;
      const a = [0, 1, 2].map(j => (p[i + 3 + j] ?? 0) - (p[i + j] ?? 0));
      const b = [0, 1, 2].map(j => (p[i + 9 + j] ?? 0) - (p[i + j] ?? 0));
      const area = Math.hypot((a[1] ?? 0) * (b[2] ?? 0) - (a[2] ?? 0) * (b[1] ?? 0),
        (a[2] ?? 0) * (b[0] ?? 0) - (a[0] ?? 0) * (b[2] ?? 0),
        (a[0] ?? 0) * (b[1] ?? 0) - (a[1] ?? 0) * (b[0] ?? 0));
      totals[mesh.material] = (totals[mesh.material] ?? 0) + area;
    }
  }
  return totals;
}
describe("background spatial meshing", () => {
  it.each([64, 128])("preserves exposed areas and material boundaries at span %i", span => {
    const blocks: MeshBlock[] = [];
    for (let x = 29; x < 35; x++) for (let y = 29; y < 35; y++) for (let z = 29; z < 35; z++) {
      blocks.push({ dx: x, dy: y, dz: z, k: x < 32 ? "stone" : y < 32 ? "glass" : z < 32 ? "gold" : "glow" });
    }
    const chunks = [...meshVoxelChunks(blocks, span, {})];
    expect(chunks.length).toBe(8);
    expect(chunks.reduce((n, c) => n + c.blocks, 0)).toBe(216);
    expect(areas(chunks)).toEqual(areas([meshVoxels(blocks, span, {})]));
  });
  it("never emits hidden seam faces between adjacent opaque chunks", () => {
    const chunks = [...meshVoxelChunks([{ dx: 31, dy: 0, dz: 0, k: "stone" }, { dx: 32, dy: 0, dz: 0, k: "stone" }], 64, {})];
    expect(chunks.map(c => c.quads)).toEqual([5, 5]);
    expect(areas(chunks)).toEqual({ solid: 10 });
  });
  it("deduplicates coordinates, clips invalid voxels, and streams low chunks first", () => {
    const chunks = [...meshVoxelChunks([{ dx: 0, dy: 63, dz: 0, k: "stone" }, { dx: 0, dy: 0, dz: 0, k: "gold" },
      { dx: 0, dy: 0, dz: 0, k: "glow" }, { dx: 64, dy: 0, dz: 0, k: "stone" }], 64, {})];
    expect(chunks.map(c => c.blocks)).toEqual([1, 1]);
    expect(chunks[0]?.meshes[0]?.material).toBe("glow");
    expect([...meshVoxelChunks([], 64, {})]).toEqual([]);
  });
});