import { meshVoxelChunks } from "./voxel-mesh";
import type { MeshBlock, MeshPalette } from "./voxel-mesh";
// Only imported by Vite's browser Worker URL, never by an SSR module.
const scope = globalThis as unknown as {
  onmessage: ((event: MessageEvent<{ blocks: MeshBlock[]; span: number; palette: MeshPalette; next?: boolean }>) => void) | null;
  postMessage: (message: unknown, transfer: ArrayBuffer[]) => void;
};
let resume: (() => void) | undefined;
scope.onmessage = async ({ data }) => {
  if (data.next) { resume?.(); resume = undefined; return; }
  try {
    for (const chunk of meshVoxelChunks(data.blocks, data.span, data.palette)) {
      const transfer = chunk.meshes.flatMap(m => [m.positions.buffer, m.normals.buffer, m.colors.buffer, m.indices.buffer]) as ArrayBuffer[];
      const accepted = new Promise<void>(resolve => { resume = resolve; });
      scope.postMessage({ chunk }, transfer);
      // Backpressure: don't produce another chunk while the main thread is busy with this one.
      await accepted;
    }
    scope.postMessage({ complete: true }, []);
  } catch (error) {
    scope.postMessage({ error: error instanceof Error ? error.message : "Voxel meshing failed" }, []);
  }
};
