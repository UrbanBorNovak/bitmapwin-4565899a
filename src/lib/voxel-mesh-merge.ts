/** Display-only: joins streamed surface chunks so a finished build costs one draw per material (or one in total). */
import type { SurfaceMesh, VoxelMaterial } from "./voxel-mesh";

const ORDER: VoxelMaterial[] = ["solid", "gold", "glow", "glass"];

/** `single` folds every material into one opaque mesh — used for builds seen from afar. */
export function mergeSurfaceMeshes(meshes: readonly SurfaceMesh[], single = false): SurfaceMesh[] {
  const groups = new Map<VoxelMaterial, SurfaceMesh[]>();
  for (const mesh of meshes) {
    if (!mesh.indices.length) continue;
    const key: VoxelMaterial = single ? "solid" : mesh.material;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(mesh);
  }
  const out: SurfaceMesh[] = [];
  for (const material of ORDER) {
    const list = groups.get(material);
    if (!list) continue;
    if (list.length === 1 && list[0]!.material === material) { out.push(list[0]!); continue; }
    let vertices = 0, indices = 0;
    for (const m of list) { vertices += m.positions.length / 3; indices += m.indices.length; }
    const merged: SurfaceMesh = { material, positions: new Float32Array(vertices * 3), normals: new Float32Array(vertices * 3), colors: new Float32Array(vertices * 3), indices: new Uint32Array(indices) };
    let v = 0, i = 0;
    for (const m of list) {
      merged.positions.set(m.positions, v * 3);
      merged.normals.set(m.normals, v * 3);
      merged.colors.set(m.colors, v * 3);
      for (let k = 0; k < m.indices.length; k++) merged.indices[i + k] = m.indices[k]! + v;
      v += m.positions.length / 3;
      i += m.indices.length;
    }
    out.push(merged);
  }
  return out;
}
