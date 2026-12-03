/** Local placement never waits for remote chain telemetry or grants ownership. */
export function oasisSpawnHeight(initialHeight: number | undefined, tipHeight: number): number | null {
  if (initialHeight === undefined || !Number.isInteger(initialHeight) || initialHeight < 0 || initialHeight >= 1_000_000) return null;
  return tipHeight > 0 && initialHeight > tipHeight ? null : initialHeight;
}

export const OASIS_SCENE_READY_EVENT = "bitmap:oasis-scene-ready";