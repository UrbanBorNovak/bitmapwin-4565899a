/** Shared room immersion: gentle diorama parallax camera and drifting dust motes (one draw call). */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { InstancedMesh, Object3D, Vector3 } from "three";
import { focusOn, type RoomViewControl } from "@/lib/room-zoom";

/** Motion preferences: reduced-motion users get a still camera and slow dust; touch devices skip pointer sway. */
export function useMotionPrefs() {
  const [p, setP] = useState({ reduced: false, coarse: false });
  useEffect(() => {
    const r = window.matchMedia("(prefers-reduced-motion: reduce)");
    const c = window.matchMedia("(pointer: coarse)");
    const up = () => setP({ reduced: r.matches, coarse: c.matches });
    up(); r.addEventListener("change", up); c.addEventListener("change", up);
    return () => { r.removeEventListener("change", up); c.removeEventListener("change", up); };
  }, []);
  return p;
}

/** Camera sways up to PARALLAX units with the pointer around its home spot, always looking at `at`.
 *  Still on reduced motion and on touch (a tap would jerk the view right as you aim at a hotspot). */
export const PARALLAX = 0.35;
/** Fit zoom to the canvas shape: wide screens keep `base`, tall phones pull back so the whole room stays in frame. */
export const ROOM_ZOOM = 1.5;
export function fitZoom(aspect: number, base = ROOM_ZOOM) {
  return base * Math.min(1, Math.max(0.42, aspect / 1.9));
}
export function fitCamera(camera: { zoom: number; updateProjectionMatrix(): void }, aspect: number, base = ROOM_ZOOM) {
  const z = fitZoom(aspect, base);
  if (Math.abs(camera.zoom - z) > 0.005) { camera.zoom = z; camera.updateProjectionMatrix(); }
}
type ViewCamera = { projectionMatrix: { elements: ArrayLike<number> }; updateMatrixWorld(): void; clearViewOffset(): void; setViewOffset(fw: number, fh: number, x: number, y: number, w: number, h: number): void };
/** Eases the room view toward its target and crops the camera to it (view offset), once per frame.
 *  Also publishes the crop's screen shift as --room-dx/--room-dy on the room frame, because 3D-placed
 *  HTML (the café TV) follows the camera's angle and scale but not its off-centre crop. */
function useRoomView(view: { current: RoomViewControl } | undefined, reduced: boolean) {
  const probe = useRef(new Vector3());
  const applied = useRef("");
  return (camera: ViewCamera, size: { width: number; height: number }, dt: number, canvas: HTMLCanvasElement) => {
    const ctl = view?.current;
    if (!ctl) return;
    if (ctl.focus) {
      // Where the requested world point sits in the full room view, from its place in the current one.
      camera.updateMatrixWorld();
      const n = probe.current.set(...ctl.focus.at).project(camera as never);
      const c = ctl.current;
      ctl.target = focusOn(c.x + (n.x + 1) / 2 / c.s, c.y + (1 - n.y) / 2 / c.s, ctl.focus.s);
      ctl.focus = null;
    }
    const kz = reduced ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 9);
    const c = ctl.current, t = ctl.target;
    c.s += (t.s - c.s) * kz; c.x += (t.x - c.x) * kz; c.y += (t.y - c.y) * kz;
    if (Math.abs(t.s - c.s) < 0.001) { c.s = t.s; c.x = t.x; c.y = t.y; }
    const key = `${c.s.toFixed(4)}|${c.x.toFixed(4)}|${c.y.toFixed(4)}|${size.width}|${size.height}`;
    if (key === applied.current) return;
    applied.current = key;
    if (c.s <= 1.0005) camera.clearViewOffset();
    else camera.setViewOffset(size.width, size.height, c.x * size.width, c.y * size.height, size.width / c.s, size.height / c.s);
    const e = camera.projectionMatrix.elements;
    const frame = canvas.closest<HTMLElement>("[data-room-zoom-root]");
    frame?.style.setProperty("--room-dx", `${(-(e[8] ?? 0) * size.width / 2).toFixed(2)}px`);
    frame?.style.setProperty("--room-dy", `${((e[9] ?? 0) * size.height / 2).toFixed(2)}px`);
  };
}

/** For rooms that keep their own camera: adds the zoom and pan view on top of it. Mount after the room's camera. */
export function RoomViewCam({ view }: { view: { current: RoomViewControl } }) {
  const { reduced } = useMotionPrefs();
  const apply = useRoomView(view, reduced);
  useFrame(({ camera, size, gl }, dt) => apply(camera as never, size, dt, gl.domElement));
  return null;
}

/** `view` (optional) adds screen-space zoom and pan: only part of the full room view is drawn, at full
 *  sharpness, through the camera's view offset — so picking and labels follow without any extra maths. */
export function DioramaCam({ home, at, zoom = ROOM_ZOOM, view }: { home: [number, number, number]; at: [number, number, number]; zoom?: number; view?: { current: RoomViewControl } }) {
  const off = useRef(new Vector3());
  const { reduced, coarse } = useMotionPrefs();
  const still = reduced || coarse;
  const apply = useRoomView(view, reduced);
  useFrame(({ camera, pointer, size, gl }, dt) => {
    fitCamera(camera, size.width / Math.max(1, size.height), zoom);
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 3);
    const scale = view?.current.current.s ?? 1;
    // Sway less the closer you are, so a zoomed-in view stays steady under the pointer.
    const px = still ? 0 : pointer.x / scale, py = still ? 0 : pointer.y / scale;
    off.current.x += (px * PARALLAX - off.current.x) * k;
    off.current.y += (py * PARALLAX * 0.5 - off.current.y) * k;
    camera.position.set(home[0] + off.current.x, home[1] + off.current.y, home[2] - off.current.x * 0.6);
    camera.lookAt(at[0], at[1], at[2]);
    apply(camera as never, size, dt, gl.domElement);
  });
  return null;
}

/** Slow-drifting motes inside a room box; colour sets the mood (warm café, neon arcade). Fewer on touch devices. */
export function DustMotes({ count: want = 60, color = "#ffd9a0", box = [7, 3.5, 7] as [number, number, number] }) {
  const { reduced, coarse } = useMotionPrefs();
  const count = coarse ? Math.ceil(want * 0.4) : want;
  const speed = reduced ? 0.25 : 1;
  const ref = useRef<InstancedMesh>(null);
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({
    x: (((i * 73) % 100) / 100 - 0.5) * box[0], y: ((i * 37) % 100) / 100 * box[1], z: (((i * 51) % 100) / 100 - 0.5) * box[2], p: i * 1.7,
  })), [count, box]);
  const o = useMemo(() => new Object3D(), []);
  const last = useRef(0);
  useFrame(({ clock }) => {
    const m = ref.current; if (!m) return;
    const t = clock.elapsedTime * speed;
    // dust is slow: ~30 updates/s is plenty and halves the matrix work
    if (clock.elapsedTime - last.current < 1 / 30) return;
    last.current = clock.elapsedTime;
    seeds.forEach((s, i) => {
      o.position.set(s.x + Math.sin(t * 0.2 + s.p) * 0.3, 0.2 + ((s.y + t * 0.08) % box[1]), s.z + Math.cos(t * 0.15 + s.p) * 0.3);
      o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} raycast={() => null}>
      <boxGeometry args={[0.025, 0.025, 0.025]} />
      <meshBasicMaterial color={color} transparent opacity={0.4} depthWrite={false} />
    </instancedMesh>
  );
}
