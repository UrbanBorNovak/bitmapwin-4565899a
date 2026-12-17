/** Screen-space zoom for fixed-camera rooms: the visible part of the full room view.
 *  x/y are the top-left corner of the visible rect as fractions of the full view; its size is 1/s. */
export type RoomView = { s: number; x: number; y: number };
export const ROOM_ZOOM_MIN = 1;
export const ROOM_ZOOM_MAX = 4;
export const FULL_VIEW: RoomView = { s: 1, x: 0, y: 0 };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Keep the scale in range and the visible rect inside the room view. */
export function clampView(v: RoomView): RoomView {
  const s = clamp(v.s, ROOM_ZOOM_MIN, ROOM_ZOOM_MAX);
  const w = 1 / s;
  return { s, x: clamp(v.x, 0, 1 - w), y: clamp(v.y, 0, 1 - w) };
}

/** Zoom to `scale`, keeping the point under (u, v) — fractions of the canvas — where it is. */
export function zoomTo(view: RoomView, scale: number, u = 0.5, v = 0.5): RoomView {
  const s = clamp(scale, ROOM_ZOOM_MIN, ROOM_ZOOM_MAX);
  const px = view.x + u / view.s, py = view.y + v / view.s;
  return clampView({ s, x: px - u / s, y: py - v / s });
}

/** Wheel / trackpad step scaled by how far the wheel moved, so one flick never slams to the limit. */
export function wheelScale(scale: number, deltaY: number, deltaMode: number): number {
  const dy = deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? 100 : 1);
  return clamp(scale * Math.exp(-dy * 0.0015), ROOM_ZOOM_MIN, ROOM_ZOOM_MAX);
}

/** Drag by (du, dv) fractions of the canvas. */
export function panBy(view: RoomView, du: number, dv: number): RoomView {
  return clampView({ s: view.s, x: view.x - du / view.s, y: view.y - dv / view.s });
}

/** Centre the view on a point of the full room view at `scale`. */
export function focusOn(px: number, py: number, scale: number): RoomView {
  const s = clamp(scale, ROOM_ZOOM_MIN, ROOM_ZOOM_MAX);
  return clampView({ s, x: px - 0.5 / s, y: py - 0.5 / s });
}

/** Shared between the room's controls (writes `target`) and its camera (eases `current` toward it). */
export type RoomViewControl = {
  target: RoomView;
  current: RoomView;
  /** One-shot request: centre on this world point; the camera resolves it to a target. */
  focus: { at: [number, number, number]; s: number } | null;
};
export const newRoomViewControl = (): RoomViewControl => ({ target: { ...FULL_VIEW }, current: { ...FULL_VIEW }, focus: null });
