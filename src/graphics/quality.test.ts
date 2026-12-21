import { afterEach, describe, expect, it, vi } from "vitest";
import { qualitySettings } from "./quality";

const saved = { mode: "auto" as const, overrides: { shadows: true, viewDistance: "far" as const, plotGlow: true } };

describe("phone quality", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ignores saved shadows, far view and glow on touch screens", () => {
    vi.stubGlobal("window", { ontouchstart: null });
    vi.stubGlobal("navigator", { maxTouchPoints: 5 });
    const q = qualitySettings(saved, "high");
    expect(q.shadows).toBe(false);
    expect(q.viewDistance).toBe("medium");
    expect(q.plotGlow).toBe(false);
  });

  it("still honours saved shadows on desktop", () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("navigator", { maxTouchPoints: 0 });
    expect(qualitySettings(saved, "high").shadows).toBe(true);
  });

  it("draws medium and high sharp with smoothed edges, and keeps low light", () => {
    vi.stubGlobal("window", { devicePixelRatio: 2 });
    vi.stubGlobal("navigator", { maxTouchPoints: 0 });
    const plain = { mode: "auto" as const, overrides: {} };
    const high = qualitySettings(plain, "high");
    expect(high.antialias).toBe(true);
    expect(high.shadows).toBe(true);
    expect(high.pixelRatio * high.renderScale).toBe(1.75);
    const medium = qualitySettings(plain, "medium");
    expect(medium.antialias).toBe(true);
    expect(medium.shadows).toBe(false);
    expect(medium.pixelRatio * medium.renderScale).toBe(1.5);
    const low = qualitySettings(plain, "low");
    expect(low.antialias).toBe(false);
    expect(low.shadows).toBe(false);
    expect(low.pixelRatio * low.renderScale).toBe(0.75);
  });
});
