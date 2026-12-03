/** Bounded worker scheduling: cancelled builds never hold the queue or update a newer scene. */
import type { MeshBlock, MeshPalette, MeshResult } from "./voxel-mesh";
type Job = { blocks: MeshBlock[]; span: number; palette: MeshPalette; done: (result: MeshResult | null) => void; cancelled: boolean; worker?: Worker; timer?: ReturnType<typeof setTimeout> };
const queue: Job[] = [];
const active = new Set<Job>();
const MAX_WORKERS = 2;
function release(job: Job) {
  job.worker?.terminate();
  if (job.timer !== undefined) clearTimeout(job.timer);
  active.delete(job);
}
function pump() {
  while (active.size < MAX_WORKERS && queue.length) {
    const job = queue.shift();
    if (!job || job.cancelled) continue;
    active.add(job);
    let settled = false;
    const finish = (result: MeshResult | null) => {
      if (settled) return;
      settled = true;
      release(job);
      if (!job.cancelled) job.done(result);
      pump();
    };
    try {
      const worker = new Worker(new URL("./voxel-mesh-worker.ts", import.meta.url), { type: "module" });
      job.worker = worker;
      worker.onmessage = (event: MessageEvent<{ result?: MeshResult; error?: string }>) => finish(event.data.result ?? null);
      worker.onerror = () => finish(null);
      worker.onmessageerror = () => finish(null);
      job.timer = setTimeout(() => finish(null), 20_000);
      worker.postMessage({ blocks: job.blocks, span: job.span, palette: job.palette });
    } catch {
      finish(null);
    }
  }
}
export function requestVoxelMesh(blocks: MeshBlock[], span: number, palette: MeshPalette, done: Job["done"]) {
  const job: Job = { blocks, span, palette, done, cancelled: false };
  queue.push(job);
  pump();
  return () => {
    job.cancelled = true;
    const i = queue.indexOf(job);
    if (i >= 0) queue.splice(i, 1);
    release(job);
    pump();
  };
}
