/**
 * SPEED REPORT — turns raw frame times into the few numbers worth reading on a
 * device: the average, and the slow end (the frames you feel as stutter).
 */

export type FrameSummary = {
  /** Frames in the window. */
  frames: number;
  /** Time the window covers, in milliseconds. */
  spanMs: number;
  /** Average frames per second over the window. */
  avgFps: number;
  /** Frames per second of the slowest 1% of frames (at least one frame). */
  lowFps: number;
  /** Longest single frame, in milliseconds. */
  worstMs: number;
};

/** Summarise frame times given in milliseconds. An empty window reads as zero. */
export function summarizeFrames(frameMs: readonly number[]): FrameSummary {
  const frames = frameMs.length;
  if (!frames) return { frames: 0, spanMs: 0, avgFps: 0, lowFps: 0, worstMs: 0 };
  let total = 0;
  for (const ms of frameMs) total += ms;
  const sorted = [...frameMs].sort((a, b) => b - a);
  const slow = Math.max(1, Math.round(frames / 100));
  let slowTotal = 0;
  for (let i = 0; i < slow; i++) slowTotal += sorted[i]!;
  return {
    frames,
    spanMs: total,
    avgFps: total > 0 ? (frames * 1000) / total : 0,
    lowFps: slowTotal > 0 ? (slow * 1000) / slowTotal : 0,
    worstMs: sorted[0]!,
  };
}

export type SpeedReport = FrameSummary & {
  drawCalls: number;
  triangles: number;
  pixelRatio: number;
  renderScale: number;
  mode: string;
  resolved: string;
  width: number;
  height: number;
  gpu: string;
  place: string;
};

/** One line a visitor can paste into a message. */
export function formatSpeedReport(r: SpeedReport): string {
  return [
    `Oasis speed at ${r.place || "unknown place"}`,
    `${Math.round(r.avgFps)} fps average`,
    `${Math.round(r.lowFps)} fps in slow moments`,
    `longest frame ${Math.round(r.worstMs)} ms`,
    `${r.drawCalls.toLocaleString("en-US")} draw calls`,
    `${r.triangles.toLocaleString("en-US")} triangles`,
    `sharpness ${r.pixelRatio.toFixed(2)} at ${Math.round(r.renderScale * 100)}%`,
    `graphics ${r.mode}/${r.resolved}`,
    `screen ${r.width}x${r.height}`,
    `chip ${r.gpu || "not reported"}`,
  ].join(" · ");
}
