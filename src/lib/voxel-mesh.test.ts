import { describe, expect, it } from "vitest";
import { meshVoxels } from "./voxel-mesh";
import type { MeshBlock } from "./voxel-mesh";
const palette = { stone: [0.3, 0.3, 0.3], brick: [0.7, 0.2, 0.1], glass: [0.5, 0.8, 0.9], gold: [0.9, 0.7, 0.2], glow: [1, 0.7, 0.3] } satisfies Record<string, [number, number, number]>;
const block = (dx: number, dy = 0, dz = 0, k = "stone"): MeshBlock => ({ dx, dy, dz, k });

describe("Forge surface meshing", () => {
  it("merges a 16×16 wall into six exterior quads rather than 3072 cube triangles", () => {
    const blocks = Array.from({ length: 256 }, (_, i) => block(i % 16, Math.floor(i / 16)));
    const result = meshVoxels(blocks, 64, palette);
    expect(result.blocks).toBe(256);
    expect(result.quads).toBe(6);
    expect(result.meshes[0]?.indices.length).toBe(36);
  });
  it("eliminates hidden faces inside a solid volume", () => {
    const blocks = Array.from({ length: 512 }, (_, i) => block(i % 8, Math.floor(i / 8) % 8, Math.floor(i / 64)));
    expect(meshVoxels(blocks, 64, palette).quads).toBe(6);
  });
  it("does not merge different block colors or hide an opaque face behind glass", () => {
    const mixed = meshVoxels([block(0), block(1, 0, 0, "brick")], 64, palette);
    expect(mixed.quads).toBe(10);
    const glass = meshVoxels([block(0), block(1, 0, 0, "glass")], 64, palette);
    expect(glass.meshes.find(m => m.material === "solid")?.indices.length).toBe(36);
    expect(glass.meshes.find(m => m.material === "glass")?.indices.length).toBe(30);
    expect(meshVoxels([block(0, 0, 0, "glass"), block(1, 0, 0, "glass")], 64, palette).quads).toBe(6);
  });
  it("keeps gold and glow in their own material meshes", () => {
    const result = meshVoxels([block(0), block(3, 0, 0, "gold"), block(6, 0, 0, "glow")], 64, palette);
    expect(result.meshes.map(m => m.material).sort()).toEqual(["glow", "gold", "solid"]);
    expect(result.quads).toBe(18);
  });
  it("preserves XL coordinates, original cell centers and input blocks", () => {
    const blocks = [block(100, 127, 90)];
    const original = JSON.stringify(blocks);
    const result = meshVoxels(blocks, 128, palette);
    const positions = result.meshes[0]?.positions;
    expect(positions).toBeDefined();
    const axes = [[], [], []] as number[][];
    positions?.forEach((value, i) => axes[i % 3]?.push(value));
    expect(axes.map(a => [Math.min(...a), Math.max(...a)])).toEqual([[35.5, 36.5], [127, 128], [25.5, 26.5]]);
    expect(JSON.stringify(blocks)).toBe(original);
  });
  it("winds every triangle outwards and keeps vertex color values", () => {
    const result = meshVoxels([block(0)], 64, palette);
    for (const mesh of result.meshes) {
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const a = mesh.indices[i], b = mesh.indices[i + 1], c = mesh.indices[i + 2];
        if (a === undefined || b === undefined || c === undefined) throw new Error("Missing triangle");
        const p = (n: number) => [mesh.positions[n * 3] ?? 0, mesh.positions[n * 3 + 1] ?? 0, mesh.positions[n * 3 + 2] ?? 0];
        const pa = p(a), pb = p(b), pc = p(c);
        const ab = pb.map((n, j) => n - (pa[j] ?? 0)), ac = pc.map((n, j) => n - (pa[j] ?? 0));
        const cross = [(ab[1] ?? 0) * (ac[2] ?? 0) - (ab[2] ?? 0) * (ac[1] ?? 0), (ab[2] ?? 0) * (ac[0] ?? 0) - (ab[0] ?? 0) * (ac[2] ?? 0), (ab[0] ?? 0) * (ac[1] ?? 0) - (ab[1] ?? 0) * (ac[0] ?? 0)];
        expect(cross.reduce((sum, n, j) => sum + n * (mesh.normals[a * 3 + j] ?? 0), 0)).toBeGreaterThan(0);
      }
      expect(mesh.colors[0]).toBeCloseTo(0.3);
    }
  });
  it("keeps air cavities open, filters out-of-canvas blocks and accepts empty builds", () => {
    expect(meshVoxels([], 64, palette).meshes).toEqual([]);
    expect(meshVoxels([block(-1), block(64), block(0)], 64, palette).blocks).toBe(1);
    const shell = Array.from({ length: 27 }, (_, i) => block(i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9))).filter(b => !(b.dx === 1 && b.dy === 1 && b.dz === 1));
    expect(meshVoxels(shell, 64, palette).quads).toBe(12);
  });
});