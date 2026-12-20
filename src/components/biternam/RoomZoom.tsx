/** Shared room zoom: wheel, pinch, drag and corner buttons over a fixed-camera room, drawn at full sharpness. */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { ROOM_ZOOM_MAX, ROOM_ZOOM_MIN, newRoomViewControl, panBy, wheelScale, zoomTo, type RoomView, type RoomViewControl } from "@/lib/room-zoom";

/** Pointer travel (px) past which a press counts as dragging the view, not clicking a hotspot. */
export const DRAG_PX = 6;
/** Canvas settings every room shares: device-sharp pixels with smoothed edges. */
export const ROOM_DPR: [number, number] = [1, 1.75];
export const ROOM_GL = { antialias: true } as const;

export type RoomZoom = {
  view: { current: RoomViewControl };
  wrap: RefObject<HTMLDivElement | null>;
  scale: number;
  setView: (next: RoomView) => void;
  /** Bring the view to a world point (the camera resolves it), or pass a saved view back with setView. */
  focus: (at: [number, number, number], s: number) => void;
};

export function useRoomZoom(): RoomZoom {
  const view = useRef(newRoomViewControl());
  const wrap = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const setView = useCallback((next: RoomView) => { view.current.focus = null; view.current.target = next; setScale(next.s); }, []);
  const focus = useCallback((at: [number, number, number], s: number) => { view.current.focus = { at, s }; setScale(s); }, []);

  useEffect(() => {
    const el = wrap.current; if (!el) return;
    /** Pointer position as fractions of the room, from client/rect ratios so the page-size zoom cancels out. */
    const at = (x: number, y: number) => {
      const r = el.getBoundingClientRect();
      return r.width && r.height ? { u: (x - r.left) / r.width, v: (y - r.top) / r.height, w: r.width, h: r.height } : { u: 0.5, v: 0.5, w: 1, h: 1 };
    };
    // Only the room itself zooms and drags; panels and buttons laid over it keep their own scrolling and clicks.
    const onRoom = (e: Event) => e.target instanceof HTMLCanvasElement;
    // Native wheel listener: React's wheel handler cannot stop the page from scrolling.
    const onWheel = (e: WheelEvent) => {
      if (!onRoom(e)) return;
      e.preventDefault();
      const p = at(e.clientX, e.clientY), t = view.current.target;
      setView(zoomTo(t, wheelScale(t.s, e.deltaY, e.deltaMode), p.u, p.v));
    };
    // One finger or mouse drags the zoomed view; two fingers pinch around their midpoint.
    const pts = new Map<number, { x: number; y: number }>();
    let pinch: { d: number; s: number } | null = null;
    const spread = () => { const [a, b] = [...pts.values()]; return a && b ? { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null; };
    const down = (e: PointerEvent) => {
      if (!onRoom(e)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const sp = spread(); pinch = sp ? { d: Math.max(1, sp.d), s: view.current.target.s } : null;
    };
    const move = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId); if (!prev) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const sp = spread(), t = view.current.target;
      if (sp && pinch) { const p = at(sp.x, sp.y); setView(zoomTo(t, pinch.s * (sp.d / pinch.d), p.u, p.v)); return; }
      if (t.s <= 1) return;
      const p = at(e.clientX, e.clientY);
      setView(panBy(t, (e.clientX - prev.x) / p.w, (e.clientY - prev.y) / p.h));
    };
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); pinch = null; };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
    };
  }, [setView]);

  return useMemo(() => ({ view, wrap, scale, setView, focus }), [scale, setView, focus]);
}

const BTN = "grid size-9 place-items-center rounded border border-border bg-card/90 text-base text-foreground hover:border-signal disabled:opacity-40";

/** The room's frame: holds the canvas (and any panels laid over it) plus the − / 100% / + buttons in its corner. */
export function RoomZoomFrame({ zoom, children }: { zoom: RoomZoom; children: ReactNode }) {
  const { view, scale, setView } = zoom;
  const step = (factor: number) => setView(zoomTo(view.current.target, view.current.target.s * factor));
  return (
    <div ref={zoom.wrap} data-room-zoom-root data-zoom={scale.toFixed(2)} className={`relative h-full w-full touch-none ${scale > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}>
      {children}
      <div role="group" aria-label="Room zoom" data-room-zoom className="absolute bottom-2 right-2 z-40 flex items-center gap-1 font-mono">
        <button type="button" aria-label="Zoom out" disabled={scale <= ROOM_ZOOM_MIN} onClick={() => step(1 / 1.5)} className={BTN}>−</button>
        <button type="button" aria-label="Reset zoom" disabled={scale <= ROOM_ZOOM_MIN} onClick={() => setView({ s: 1, x: 0, y: 0 })} className="h-9 min-w-14 rounded border border-border bg-card/90 px-2 text-[11px] text-signal hover:border-signal disabled:opacity-60">{Math.round(scale * 100).toLocaleString("en-US")}%</button>
        <button type="button" aria-label="Zoom in" disabled={scale >= ROOM_ZOOM_MAX} onClick={() => step(1.5)} className={BTN}>+</button>
      </div>
    </div>
  );
}
