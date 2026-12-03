/** Display-only surface meshing. Never used to encode inscriptions or judge collisions. */
import rectangleMesher from "./vendor/greedy-mesher.js";

export type MeshBlock = { dx: number; dy: number; dz: number; k: string };
export type VoxelMaterial = "solid" | "glass" | "gold" | "glow";
export type MeshPalette = Record<string, [number, number, number]>;
export type SurfaceMesh = {
  material: VoxelMaterial;
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
};
export type MeshResult = { meshes: SurfaceMesh[]; blocks: number; quads: number };
export const voxelMaterial = (k: string): VoxelMaterial => k === "glass" || k === "gold" || k === "glow" ? k : "solid";
const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
function rectangles(data: Uint16Array, size: number) {
  const output: number[][] = [];
  rectangleMesher({ data, shape: [size, size], stride: [1, size], offset: 0 }, output);
  return output;
}

export function meshVoxels(blocks: readonly MeshBlock[], span: number, palette: MeshPalette): MeshResult {
  const occupied = occupancy(blocks, span);
  return meshOccupied(occupied, [...occupied.values()], span, palette, span, [0, 0, 0]);
}

function occupancy(blocks: readonly MeshBlock[], span: number) {
  if (span !== 64 && span !== 128) throw new Error("Unsupported voxel span");
  const occupied = new Map<string, MeshBlock>();
  for (const b of blocks) {
    if ([b.dx, b.dy, b.dz].every(n => Number.isInteger(n) && n >= 0 && n < span)) occupied.set(key(b.dx, b.dy, b.dz), b);
  }
  return occupied;
}

/** One occupancy map preserves occlusion across chunk seams; only display faces are split. */
export function* meshVoxelChunks(blocks: readonly MeshBlock[], span: number, palette: MeshPalette): Generator<MeshResult> {
  const occupied = occupancy(blocks, span);
  const size = 32;
  const chunks = new Map<string, { origin: [number, number, number]; blocks: MeshBlock[] }>();
  for (const b of occupied.values()) {
    const origin: [number, number, number] = [Math.floor(b.dx / size) * size, Math.floor(b.dy / size) * size, Math.floor(b.dz / size) * size];
    const id = origin.join(",");
    let chunk = chunks.get(id);
    if (!chunk) { chunk = { origin, blocks: [] }; chunks.set(id, chunk); }
    chunk.blocks.push(b);
  }
  // Ground-level chunks arrive before upper detail, independent of inscription tuple order.
  for (const chunk of [...chunks.values()].sort((a, b) => a.origin[1] - b.origin[1])) {
    yield meshOccupied(occupied, chunk.blocks, span, palette, size, chunk.origin);
  }
}

function meshOccupied(occupied: Map<string, MeshBlock>, blocks: MeshBlock[], span: number, palette: MeshPalette, size: number, origin: [number, number, number]): MeshResult {
  const kinds = [...new Set([...occupied.values()].map(b => b.k))];
  const ids = new Map(kinds.map((k, i) => [k, i + 1]));
  // Only allocate masks for planes with exposed faces, not a dense span³ volume.
  const planes = new Map<string, { axis: number; sign: number; depth: number; data: Uint16Array }>();
  for (const b of blocks) {
    const xyz = [b.dx, b.dy, b.dz];
    for (let axis = 0; axis < 3; axis++) {
      const depth = xyz[axis];
      if (depth === undefined) continue;
      const u = (axis + 1) % 3, v = (axis + 2) % 3;
      for (const sign of [-1, 1]) {
        const neighbor = [...xyz];
        neighbor[axis] = depth + sign;
        const n = occupied.get(neighbor.join(","));
        // Opaque solids occlude all faces. Glass never hides the adjacent opaque surface.
        // Matching glass removes its own internal faces; glass/opaque has just the opaque face.
        if (n && (n.k !== "glass" || b.k === "glass")) continue;
        const planeDepth = depth + (sign > 0 ? 1 : 0);
        const pkey = `${axis}:${sign}:${planeDepth}`;
        let plane = planes.get(pkey);
        if (!plane) {
          plane = { axis, sign, depth: planeDepth, data: new Uint16Array(size * size) };
          planes.set(pkey, plane);
        }
        plane.data[((xyz[u] ?? 0) - (origin[u] ?? 0)) + ((xyz[v] ?? 0) - (origin[v] ?? 0)) * size] = ids.get(b.k) ?? 0;
      }
    }
  }
  const groups = new Map<VoxelMaterial, { positions: number[]; normals: number[]; colors: number[]; indices: number[] }>();
  let quads = 0;
  for (const plane of planes.values()) {
    const u = (plane.axis + 1) % 3, v = (plane.axis + 2) % 3;
    for (const rect of rectangles(plane.data, size)) {
      const [u0, v0, u1, v1, id] = rect;
      if (u0 === undefined || v0 === undefined || u1 === undefined || v1 === undefined || id === undefined) continue;
      const kind = kinds[id - 1];
      if (kind === undefined) continue;
      const material = voxelMaterial(kind);
      let group = groups.get(material);
      if (!group) {
        group = { positions: [], normals: [], colors: [], indices: [] };
        groups.set(material, group);
      }
      const start = group.positions.length / 3;
      const color = palette[kind] ?? palette["stone"] ?? [0.25, 0.25, 0.25];
      for (const [a, b] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) {
        const p = [0, 0, 0], normal = [0, 0, 0];
        p[plane.axis] = plane.depth;
        p[u] = (a ?? 0) + (origin[u] ?? 0);
        p[v] = (b ?? 0) + (origin[v] ?? 0);
        normal[plane.axis] = plane.sign;
        // Original Forge block centers are x/z = coord - span/2, y = coord + 0.5.
        group.positions.push((p[0] ?? 0) - span / 2 - 0.5, p[1] ?? 0, (p[2] ?? 0) - span / 2 - 0.5);
        group.normals.push(...normal);
        group.colors.push(...color);
      }
      group.indices.push(...(plane.sign > 0
        ? [start, start + 1, start + 2, start, start + 2, start + 3]
        : [start, start + 2, start + 1, start, start + 3, start + 2]));
      quads++;
    }
  }
  return {
    blocks: blocks.length, quads,
    meshes: [...groups].map(([material, g]) => ({ material,
      positions: new Float32Array(g.positions), normals: new Float32Array(g.normals),
      colors: new Float32Array(g.colors), indices: new Uint32Array(g.indices),
    })),
  };
}
