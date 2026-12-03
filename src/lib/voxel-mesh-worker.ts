import { meshVoxels } from "./voxel-mesh";
import type { MeshBlock, MeshPalette } from "./voxel-mesh";
// Only imported by Vite's browser Worker URL, never by an SSR module.
const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<{ blocks: MeshBlock[]; span: number; palette: MeshPalette }>) => void) | null;
  postMessage: (message: unknown, transfer: ArrayBuffer[]) => void;
};
scope.onmessage = ({ data }) => {
  try {
    const result = meshVoxels(data.blocks, data.span, data.palette);
    const transfer = result.meshes.flatMap(m => [m.positions.buffer, m.normals.buffer, m.colors.buffer, m.indices.buffer]) as ArrayBuffer[];
    scope.postMessage({ result }, transfer);
  } catch (error) {
    scope.postMessage({ error: error instanceof Error ? error.message : "Voxel meshing failed" }, []);
  }
};
