import { useEffect, useState } from "react";
import { summarizeFrames, type FrameSummary } from "./perf-report";

export type FpsSample = { fps: number; frameMs: number; drawCalls: number; triangles: number; pixelRatio: number };
let sample: FpsSample = { fps: 60, frameMs: 16.7, drawCalls: 0, triangles: 0, pixelRatio: 1 };
const listeners = new Set<() => void>();

/** Raw frame times of roughly the last ten seconds, for the speed readout. */
const WINDOW_MS = 10_000;
const ring: number[] = [];
let ringTotal = 0;
let gpuName = "";

export function reportFrame(deltaSeconds: number) {
  const ms = Math.min(deltaSeconds * 1000, 250);
  const frameMs = sample.frameMs * 0.9 + ms * 0.1;
  sample = { ...sample, frameMs, fps: 1000 / Math.max(1, frameMs) };
  ring.push(ms);
  ringTotal += ms;
  while (ring.length > 1 && ringTotal - ring[0]! > WINDOW_MS) ringTotal -= ring.shift()!;
  for (const listener of listeners) listener();
}

export function reportRenderer(drawCalls: number, triangles: number, pixelRatio: number) {
  sample = { ...sample, drawCalls, triangles, pixelRatio };
}

/** The graphics chip's own name, when the browser reveals it. */
export function reportGpu(name: string) {
  gpuName = name;
}

export function fpsSnapshot() { return sample; }
export function frameSummary(): FrameSummary { return summarizeFrames(ring); }
export function gpuSnapshot() { return gpuName; }

export function useFps() {
  const [value, setValue] = useState(sample);
  useEffect(() => {
    const timer = window.setInterval(() => setValue(sample), 500);
    return () => window.clearInterval(timer);
  }, []);
  return value;
}
