import { afterEach, describe, expect, it, vi } from "vitest";
import { requestVoxelMesh } from "./voxel-mesh-jobs";
import type { MeshResult } from "./voxel-mesh";
const result: MeshResult = { meshes: [], blocks: 1, quads: 6 };
class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: { data: { result?: MeshResult; chunk?: MeshResult; complete?: boolean } }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  terminated = false;
  postMessage = vi.fn();
  constructor() { FakeWorker.instances.push(this); }
  terminate() { this.terminated = true; }
  complete() { this.onmessage?.({ data: { result } }); }
  chunk() { this.onmessage?.({ data: { chunk: result } }); }
  finishChunks() { this.onmessage?.({ data: { complete: true } }); }
}
const cancellations: (() => void)[] = [];
function request(done = vi.fn()) {
  vi.stubGlobal("Worker", FakeWorker);
  const cancel = requestVoxelMesh([{ dx: 0, dy: 0, dz: 0, k: "stone" }], 64, {}, done);
  cancellations.push(cancel);
  return { cancel, done };
}
afterEach(() => {
  cancellations.splice(0).forEach(cancel => cancel());
  FakeWorker.instances = [];
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
describe("Forge worker queue", () => {
  it("publishes progressive chunks and completes only after the final message", () => {
    vi.stubGlobal("Worker", FakeWorker);
    const done = vi.fn(), progress = vi.fn();
    cancellations.push(requestVoxelMesh([], 64, {}, done, progress));
    FakeWorker.instances[0]?.chunk();
    FakeWorker.instances[0]?.chunk();
    expect(progress).toHaveBeenCalledTimes(2);
    expect(done).not.toHaveBeenCalled();
    FakeWorker.instances[0]?.finishChunks();
    expect(done).toHaveBeenCalledWith({ meshes: [], blocks: 2, quads: 12 });
  });
  it("suppresses chunks and completion after a cancelled partial build", () => {
    vi.stubGlobal("Worker", FakeWorker);
    const done = vi.fn(), progress = vi.fn();
    const cancel = requestVoxelMesh([], 64, {}, done, progress);
    cancellations.push(cancel);
    FakeWorker.instances[0]?.chunk();
    cancel();
    FakeWorker.instances[0]?.chunk();
    FakeWorker.instances[0]?.finishChunks();
    expect(progress).toHaveBeenCalledTimes(1);
    expect(done).not.toHaveBeenCalled();
  });
  it("acknowledges each chunk after an upload beat and cancels pending acknowledgements", () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", FakeWorker);
    const cancel = requestVoxelMesh([], 64, {}, vi.fn(), vi.fn());
    cancellations.push(cancel);
    const worker = FakeWorker.instances[0];
    worker?.chunk();
    expect(worker?.postMessage).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(32);
    expect(worker?.postMessage).toHaveBeenLastCalledWith({ next: true });
    worker?.chunk();
    cancel();
    vi.advanceTimersByTime(32);
    expect(worker?.postMessage).toHaveBeenCalledTimes(2);
  });
  it("starts at most two workers and drains queued jobs", () => {
    const first = request(), second = request(), third = request();
    expect(FakeWorker.instances.length).toBe(2);
    FakeWorker.instances[0]?.complete();
    expect(first.done).toHaveBeenCalledWith(result);
    expect(FakeWorker.instances.length).toBe(3);
    expect(second.done).not.toHaveBeenCalled();
    FakeWorker.instances[2]?.complete();
    expect(third.done).toHaveBeenCalledWith(result);
  });
  it("cancels active and queued work without publishing stale results", () => {
    const first = request();
    request();
    const queued = request();
    queued.cancel();
    first.cancel();
    FakeWorker.instances[0]?.complete();
    expect(first.done).not.toHaveBeenCalled();
    expect(queued.done).not.toHaveBeenCalled();
    expect(FakeWorker.instances.length).toBe(2);
    expect(FakeWorker.instances[0]?.terminated).toBe(true);
  });
  it("falls back on worker failure and releases the next job", () => {
    const first = request();
    request();
    request();
    FakeWorker.instances[0]?.onerror?.();
    expect(first.done).toHaveBeenCalledWith(null);
    expect(FakeWorker.instances.length).toBe(3);
  });
  it("times out a hung worker instead of hiding a build permanently", () => {
    vi.useFakeTimers();
    const job = request();
    vi.advanceTimersByTime(20_000);
    expect(job.done).toHaveBeenCalledWith(null);
    expect(FakeWorker.instances[0]?.terminated).toBe(true);
  });
});
