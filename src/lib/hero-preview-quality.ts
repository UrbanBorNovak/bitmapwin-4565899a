/**
 * HERO PREVIEW QUALITY — how much the homepage's 3D Slovenia preview draws on a given device.
 *
 * Sharpness is a pixel budget, not a fixed ratio: a small phone canvas can afford the screen's own
 * density, a large one cannot. Slower devices also get a coarser relief grid, fewer parcel fields
 * and a 30 fps pace; the pace governor then gives pixels back whenever frames still run late.
 */
export type HeroPreviewQuality = {
  /** Most pixels the preview may draw per frame. */
  pixelBudget: number;
  /** Highest pixel density used, whatever the budget allows. */
  maxDpr: number;
  /** Columns of the relief grid, west to east. */
  gridCols: number;
  /** Width of the border mask in pixels. */
  maskWidth: number;
  /** Frames drawn per second while the preview moves. */
  fps: 30 | 60;
  /** Open-land BITMAP fields drawn beside the builds. */
  landCells: number;
  /** Smoothed edges; fixed when the preview opens. */
  antialias: boolean;
};

export function heroPreviewQuality(limited: boolean): HeroPreviewQuality {
  return limited
    ? { pixelBudget: 600_000, maxDpr: 2, gridCols: 120, maskWidth: 1024, fps: 30, landCells: 8, antialias: true }
    : { pixelBudget: 2_400_000, maxDpr: 2, gridCols: 220, maskWidth: 2048, fps: 60, landCells: 16, antialias: true };
}

/** Lowest density the governor may fall to, and how much each step gives back. */
export const HERO_DPR_FLOOR = 0.75;
export const HERO_DPR_STEP = 0.25;
/** Steps the governor can take before it has nothing left to give. */
export const HERO_MAX_STEPS = 5;

/** Pixel density for a canvas of this CSS size: the screen's own, within the budget, minus the governor's steps. */
export function heroDpr(cssWidth: number, cssHeight: number, device: number, q: HeroPreviewQuality, steps = 0) {
  const area = Math.max(1, cssWidth * cssHeight);
  const fit = Math.sqrt(q.pixelBudget / area);
  const base = Math.max(1, Math.min(device, q.maxDpr, fit));
  return Math.max(HERO_DPR_FLOOR, Math.round((base - steps * HERO_DPR_STEP) * 100) / 100);
}

/** Whether frames run late enough to give sharpness back: under 70% of the pace the device was given. */
export const heroRunsLate = (fps: number, q: HeroPreviewQuality) => fps < q.fps * 0.7;
