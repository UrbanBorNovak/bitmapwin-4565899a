import { describe, expect, it } from "vitest";
import { HOUSE_PREFABS, centreOffset, housePresetPrice, stampInto } from "@/lib/forge-prefabs";
import { MEMORIAL_STATUE_ID, memorialStatue } from "@/lib/memorial-statue";
import { FORGE_SPAN, decodeBuild, encodeBuildBest } from "@/lib/voxel-populate";
import { BLOCK_IDS } from "@/lib/voxel-world";

describe("memorial statue", () => {
  const blocks = memorialStatue();
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

  it("is a free Land Forge piece with no royalty", () => {
    const piece = HOUSE_PREFABS.find((p) => p.id === MEMORIAL_STATUE_ID);
    expect(piece?.sphere).toBe("nature");
    expect(piece?.bitCost ?? 0).toBe(0);
    expect(piece?.tributeSats ?? 0).toBe(0);
    expect(housePresetPrice(MEMORIAL_STATUE_ID)).toBe(0);
  });

  it("uses only standard blocks, one per cell, inside the canvas", () => {
    expect(new Set(blocks.map((b) => key(b.dx, b.dy, b.dz))).size).toBe(blocks.length);
    for (const b of blocks) {
      expect(BLOCK_IDS).toContain(b.k);
      for (const v of [b.dx, b.dy, b.dz]) { expect(Number.isInteger(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(FORGE_SPAN); }
    }
  });

  it("has no floating block: every block is joined to the ground", () => {
    const all = new Set(blocks.map((b) => key(b.dx, b.dy, b.dz)));
    const seen = new Set<string>();
    const queue = blocks.filter((b) => b.dy === 0).map((b) => [b.dx, b.dy, b.dz] as const);
    for (const [x, y, z] of queue) seen.add(key(x, y, z));
    while (queue.length) {
      const [x, y, z] = queue.pop()!;
      for (const [ax, ay, az] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) {
        const k = key(x + ax, y + ay, z + az);
        if (all.has(k) && !seen.has(k)) { seen.add(k); queue.push([x + ax, y + ay, z + az]); }
      }
    }
    expect(seen.size).toBe(all.size);
  });

  it("survives the voxel standard round trip unchanged", () => {
    const packed = encodeBuildBest(blocks);
    const back = decodeBuild(packed.data);
    const sort = (list: typeof blocks) => list.map((b) => `${key(b.dx, b.dy, b.dz)}:${b.k}`).sort();
    expect(sort(back)).toEqual(sort(blocks));
  });
  it("stands whole in the middle of a standard BITMAP canvas", () => {
    const [ox, oz] = centreOffset(blocks, FORGE_SPAN);
    const placed = stampInto(new Map(), blocks, ox, 0, oz);
    expect(placed.size).toBe(blocks.length);
    const xs = [...placed.values()].map((b) => b.dx), zs = [...placed.values()].map((b) => b.dz);
    expect(Math.min(...xs) + Math.max(...xs)).toBeGreaterThanOrEqual(FORGE_SPAN - 2);
    expect(Math.min(...xs) + Math.max(...xs)).toBeLessThanOrEqual(FORGE_SPAN);
    expect(Math.min(...zs) + Math.max(...zs)).toBeGreaterThanOrEqual(FORGE_SPAN - 2);
    expect(Math.min(...zs) + Math.max(...zs)).toBeLessThanOrEqual(FORGE_SPAN);
  });
});
