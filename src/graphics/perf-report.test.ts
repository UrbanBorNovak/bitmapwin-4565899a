import { describe, expect, it } from "vitest";
import { formatSpeedReport, summarizeFrames } from "./perf-report";

describe("speed report", () => {
  it("reads a steady 60 fps as 60 average and 60 in slow moments", () => {
    const s = summarizeFrames(Array.from({ length: 600 }, () => 1000 / 60));
    expect(Math.round(s.avgFps)).toBe(60);
    expect(Math.round(s.lowFps)).toBe(60);
  });

  it("shows stutter in the slow figure while the average stays high", () => {
    // 594 smooth frames and six 100 ms hitches: the slowest 1% is those six.
    const frames = [...Array.from({ length: 594 }, () => 1000 / 60), ...Array.from({ length: 6 }, () => 100)];
    const s = summarizeFrames(frames);
    expect(s.avgFps).toBeGreaterThan(55);
    expect(Math.round(s.lowFps)).toBe(10);
    expect(s.worstMs).toBe(100);
  });

  it("reads an empty window as zero rather than infinity", () => {
    expect(summarizeFrames([])).toEqual({ frames: 0, spanMs: 0, avgFps: 0, lowFps: 0, worstMs: 0 });
  });

  it("puts every measured figure in the pasted line", () => {
    const line = formatSpeedReport({ frames: 600, spanMs: 10000, avgFps: 58.6, lowFps: 31.2, worstMs: 48.4, drawCalls: 116, triangles: 181234, pixelRatio: 1.5, renderScale: 0.8, mode: "auto", resolved: "medium", width: 390, height: 713, gpu: "Apple GPU", place: "545362.bitmap" });
    for (const part of ["545362.bitmap", "59 fps average", "31 fps in slow moments", "48 ms", "116 draw calls", "181,234 triangles", "1.50 at 80%", "auto/medium", "390x713", "Apple GPU"]) expect(line).toContain(part);
  });
});
