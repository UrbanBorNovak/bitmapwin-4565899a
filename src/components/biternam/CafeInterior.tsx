/** Bit-Café interior: fixed high-angle camera drawn at full sharpness, zoom and pan over the room, verb-bar hotspots. */
import { OnChainExhibit } from "@/components/biternam/OnChainExhibit";
import { GearShelf } from "@/components/biternam/GearShelf";
import { CafeStreamTV } from "@/components/biternam/CafeStreamTV";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { events as r3fEvents, useFrame, type RootState, type ThreeEvent } from "@react-three/fiber";
import type { Group } from "three";
import { Html } from "@react-three/drei";
import { SafeCanvas } from "@/components/game/SafeCanvas";
import { DioramaCam, DustMotes } from "@/components/biternam/RoomAtmosphere";
import type { CafeHotspot } from "@/lib/cafe-verbs";
import { ROOM_ZOOM_MAX, ROOM_ZOOM_MIN, newRoomViewControl, panBy, wheelScale, zoomTo, type RoomView } from "@/lib/room-zoom";
import { ToonPixelRig } from "@/components/toon/ToonPixelRig";
import { CREW_PIXEL_AVATAR } from "@/lib/biternam-quests";
import { CafePatrons, CafeSmoke } from "@/components/biternam/CafeLife";
const still = { current: false };

const WALL = "#2f2622", WOOD = "#7a5233", DARK = "#4d321f", TRIM = "#f7931a", NEON = "#28e0ff";
/** Pointer travel (px) past which a press counts as dragging the view, not clicking a hotspot. */
const DRAG_PX = 6;
/** How close the view comes when a guest talks to Urban, and the point it centres on. */
const URBAN_FOCUS = { at: [-1.25, 1.15, -3.35] as [number, number, number], s: 2.4 };
type HP = { onHit: (h: CafeHotspot) => void; onHover: (h: CafeHotspot | null) => void };

function Hot({ id, onHit, onHover, children, ...rest }: HP & { id: CafeHotspot; children: ReactNode; position?: [number, number, number]; rotation?: [number, number, number] }) {
  return (
    <group {...rest}
      onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta > DRAG_PX) return; onHit(id); }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onHover(id); }}
      onPointerOut={() => onHover(null)}>{children}</group>
  );
}

const zoomSafeEvents = (store: Parameters<typeof r3fEvents>[0]) => ({
  ...r3fEvents(store),
  compute(e: { clientX: number; clientY: number }, state: RootState) {
    const r = state.gl.domElement.getBoundingClientRect();
    state.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    state.raycaster.setFromCamera(state.pointer, state.camera);
  },
});


function Person({ body, skin, hot, shades }: { body: string; skin: string; hot: boolean; shades?: boolean }) {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}><ringGeometry args={[0.45, 0.58, 20]} /><meshBasicMaterial color={TRIM} transparent opacity={hot ? 1 : 0.4} /></mesh>
      <mesh position={[0, 0.75, 0]} castShadow><boxGeometry args={[0.55, 0.7, 0.32]} /><meshStandardMaterial color={body} /></mesh>
      <mesh position={[0, 1.3, 0]}><boxGeometry args={[0.42, 0.42, 0.4]} /><meshStandardMaterial color={skin} /></mesh>
      {shades ? <mesh position={[0, 1.34, 0.21]}><boxGeometry args={[0.36, 0.09, 0.02]} /><meshBasicMaterial color="#050505" /></mesh> : null}
    </group>
  );
}

function Droid({ hot, dancing }: { hot: boolean; dancing: boolean }) {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = clock.elapsedTime;
    g.current.rotation.y = dancing ? Math.sin(t * 6) * 0.8 : Math.sin(t) * 0.1;
    g.current.position.y = dancing ? Math.abs(Math.sin(t * 6)) * 0.2 : 0;
  });
  return (
    <group ref={g}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.02}><ringGeometry args={[0.45, 0.58, 20]} /><meshBasicMaterial color={TRIM} transparent opacity={hot ? 1 : 0.4} /></mesh>
      <mesh position-y={0.6}><cylinderGeometry args={[0.3, 0.35, 1.2, 8]} /><meshStandardMaterial color="#8a8f99" metalness={0.6} roughness={0.4} /></mesh>
      <mesh position-y={1.35}><boxGeometry args={[0.5, 0.35, 0.4]} /><meshStandardMaterial color="#5c6270" /></mesh>
      <mesh position={[0, 1.37, 0.21]}><boxGeometry args={[0.32, 0.08, 0.02]} /><meshBasicMaterial color={dancing ? TRIM : NEON} /></mesh>
    </group>
  );
}

function Jukebox({ playing, hot }: { playing: boolean; hot: boolean }) {
  const m = useRef<THREE_Mesh>(null);
  useFrame(({ clock }) => { if (m.current) m.current.material.emissiveIntensity = playing ? 0.6 + Math.sin(clock.elapsedTime * 8) * 0.4 : hot ? 0.6 : 0.2; });
  return (
    <group>
      <mesh position-y={0.8} castShadow><boxGeometry args={[0.9, 1.6, 0.6]} /><meshStandardMaterial color="#5a2a1f" /></mesh>
      <mesh ref={m as never} position={[0, 1.2, 0.31]}><boxGeometry args={[0.7, 0.6, 0.02]} /><meshStandardMaterial color={TRIM} emissive={TRIM} emissiveIntensity={0.2} /></mesh>
    </group>
  );
}
type THREE_Mesh = { material: { emissiveIntensity: number } };

export function CafeInterior({ onHit, onHover, hover, hasCoin, distracted, falling, focusUrban = false }: HP & {
  hover: CafeHotspot | null; hasCoin: boolean; distracted: boolean; falling: boolean; focusUrban?: boolean;
}) {
  const hp = { onHit, onHover };
  const view = useRef(newRoomViewControl());
  const wrap = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const setView = useCallback((next: RoomView) => { view.current.focus = null; view.current.target = next; setScale(next.s); }, []);
  /** Pointer position as fractions of the room, from client/rect ratios so the page-size zoom cancels out. */
  const at = (x: number, y: number) => {
    const r = wrap.current?.getBoundingClientRect();
    return r && r.width && r.height ? { u: (x - r.left) / r.width, v: (y - r.top) / r.height, w: r.width, h: r.height } : { u: 0.5, v: 0.5, w: 1, h: 1 };
  };

  // Wheel and trackpad pinch zoom toward the pointer (native listener: React's wheel handler cannot stop page scroll).
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = at(e.clientX, e.clientY), t = view.current.target;
      setView(zoomTo(t, wheelScale(t.s, e.deltaY, e.deltaMode), p.u, p.v));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setView]);

  // One finger or mouse drags the zoomed view; two fingers pinch around their midpoint.
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; s: number } | null>(null);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const spread = () => { const [a, b] = [...pts.current.values()]; return a && b ? { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null; };
    const down = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.("[data-room-zoom]")) return;
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const sp = spread(); pinch.current = sp ? { d: Math.max(1, sp.d), s: view.current.target.s } : null;
    };
    const move = (e: PointerEvent) => {
      const prev = pts.current.get(e.pointerId); if (!prev) return;
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const sp = spread(), t = view.current.target;
      if (sp && pinch.current) { const p = at(sp.x, sp.y); setView(zoomTo(t, pinch.current.s * (sp.d / pinch.current.d), p.u, p.v)); return; }
      if (t.s <= 1) return;
      const p = at(e.clientX, e.clientY);
      setView(panBy(t, (e.clientX - prev.x) / p.w, (e.clientY - prev.y) / p.h));
    };
    const up = (e: PointerEvent) => { pts.current.delete(e.pointerId); pinch.current = null; };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
    };
  }, [setView]);

  // Talking to Urban brings the view to the bar, then returns to where the guest was looking.
  const before = useRef<RoomView | null>(null);
  useEffect(() => {
    if (focusUrban) {
      before.current = { ...view.current.target };
      view.current.focus = URBAN_FOCUS; setScale(URBAN_FOCUS.s);
    } else if (before.current) { setView(before.current); before.current = null; }
  }, [focusUrban, setView]);

  const step = (factor: number) => setView(zoomTo(view.current.target, view.current.target.s * factor));
  const zoomBtn = "grid size-9 place-items-center rounded border border-border bg-card/90 text-base text-foreground hover:border-signal disabled:opacity-40";
  return (
    <div ref={wrap} data-zoom={scale.toFixed(2)} className={`relative h-full w-full touch-none ${scale > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}>
      <SafeCanvas events={zoomSafeEvents} dpr={[1, 1.75]} shadows="percentage" gl={{ antialias: true }} camera={{ position: [8, 9, 11], fov: 42, zoom: 1.65 }}
        onPointerMissed={() => onHover(null)}>
        <DioramaCam home={[8, 9, 11]} at={[0.2, 0.9, 0.4]} view={view} />
        <DustMotes color="#ffc980" />
        <color attach="background" args={["#100c0a"]} />
        <fog attach="fog" args={["#100c0a", 14, 26]} />
        <ambientLight intensity={0.6} color="#ffd9b0" />
        <pointLight position={[0, 4, 0]} intensity={28} color="#ffb060" castShadow />
        <pointLight position={[-3, 2.5, -3]} intensity={8} color={NEON} />
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} position={[i - 3.5, -0.05, 0]} receiveShadow><boxGeometry args={[0.96, 0.1, 8]} /><meshStandardMaterial color={i % 2 ? WOOD : DARK} /></mesh>
        ))}
        <mesh position={[0, 2, -4]}><boxGeometry args={[8, 4, 0.2]} /><meshStandardMaterial color={WALL} /></mesh>
        <mesh position={[-4, 2, 0]}><boxGeometry args={[0.2, 4, 8]} /><meshStandardMaterial color={WALL} /></mesh>
        <mesh position={[-1.6, 3.55, -3.88]}><boxGeometry args={[3, 0.3, 0.04]} /><meshStandardMaterial color={NEON} emissive={NEON} emissiveIntensity={0.9} /></mesh>
        {/* Bar counter */}
        <mesh position={[0.5, 0.55, -2.6]} castShadow><boxGeometry args={[5, 1.1, 0.8]} /><meshStandardMaterial color={DARK} /></mesh>
        <mesh position={[0.5, 1.12, -2.6]}><boxGeometry args={[5.1, 0.06, 0.9]} /><meshStandardMaterial color={TRIM} metalness={0.7} roughness={0.3} /></mesh>
        <Hot id="droid" {...hp} position={[0.5, 0, -3.4]}><Droid hot={hover === "droid"} dancing={distracted} /></Hot>
        {/* Stylized resident, distinct from the portrait and the quest-gating droid. */}
        <Hot id="urban" {...hp} position={[-1.25, 0, -3.35]} rotation={[0, 0.35, 0]}>
          <Person body="#171719" skin="#d9b08c" hot={hover === "urban"} />
          <mesh position={[0, 1.52, 0]}><boxGeometry args={[0.44, 0.12, 0.41]} /><meshStandardMaterial color="#201b19" /></mesh>
          <mesh position={[0, 1.16, 0.206]}><boxGeometry args={[0.35, 0.16, 0.02]} /><meshStandardMaterial color="#392b24" /></mesh>
          <mesh position={[0, 0.79, 0.17]}><boxGeometry args={[0.35, 0.55, 0.025]} /><meshStandardMaterial color={DARK} /></mesh>
          <mesh position={[0, 1.03, 0.19]}><boxGeometry args={[0.36, 0.04, 0.02]} /><meshStandardMaterial color={TRIM} /></mesh>
          <Html position={[0, 1.9, 0]} center style={{ pointerEvents: "none" }}>
            <span className="whitespace-nowrap rounded border border-primary/60 bg-background/90 px-2 py-1 font-mono text-[10px] text-primary">URBAN · BARTENDER</span>
          </Html>
        </Hot>
        {!hasCoin ? (
          <Hot id="coin" {...hp} position={[2.2, 1.18, -2.4]}>
            <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.14, 0.14, 0.04, 12]} /><meshStandardMaterial color={TRIM} emissive={TRIM} emissiveIntensity={hover === "coin" ? 1 : 0.5} /></mesh>
          </Hot>
        ) : null}
        {/* dev9 booth: bench against the wall, table in front, Elevated Dabber (dev9 moved to his Batcave) standing at the table's open side */}
        <mesh position={[-3.45, 0.25, 1.2]}><boxGeometry args={[0.7, 0.5, 2.2]} /><meshStandardMaterial color="#6b1f1f" /></mesh>
        <mesh position={[-3.75, 0.85, 1.2]}><boxGeometry args={[0.15, 0.9, 2.2]} /><meshStandardMaterial color="#5a1818" /></mesh>
        <mesh position={[-2.5, 0.75, 1.2]}><boxGeometry args={[0.9, 0.08, 1.2]} /><meshStandardMaterial color={WOOD} /></mesh>
        <mesh position={[-2.5, 0.37, 1.2]}><cylinderGeometry args={[0.06, 0.12, 0.74, 6]} /><meshStandardMaterial color="#222" metalness={0.6} /></mesh>
        {/* CRT terminal + mug on the table */}
        <mesh position={[-2.6, 0.97, 1.0]}><boxGeometry args={[0.4, 0.36, 0.36]} /><meshStandardMaterial color="#c9c2b0" /></mesh>
        <mesh position={[-2.39, 0.99, 1.0]}><boxGeometry args={[0.02, 0.24, 0.28]} /><meshStandardMaterial color="#0a3" emissive="#2f6" emissiveIntensity={0.9} /></mesh>
        <mesh position={[-2.4, 0.84, 1.55]}><cylinderGeometry args={[0.06, 0.06, 0.12, 8]} /><meshStandardMaterial color={TRIM} /></mesh>
        <Hot id="dev9" {...hp} position={[-1.65, 0, 1.2]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh rotation-x={-Math.PI / 2} position-y={0.02}><ringGeometry args={[0.45, 0.58, 20]} /><meshBasicMaterial color={TRIM} transparent opacity={hover === "dev9" ? 1 : 0.4} /></mesh>
          <ToonPixelRig inscriptionId={CREW_PIXEL_AVATAR["dabber"]!} pose="talk" movingRef={still} fallback={<Person body="#1a1a22" skin="#d9b08c" shades hot={hover === "dev9"} />} />
        </Hot>
        {/* Bar stools */}
        {[-1.2, 0, 3].map((x) => (
          <group key={x} position={[x, 0, -1.75]}>
            <mesh position-y={0.35}><cylinderGeometry args={[0.05, 0.18, 0.7, 6]} /><meshStandardMaterial color="#333" metalness={0.7} roughness={0.3} /></mesh>
            <mesh position-y={0.74}><cylinderGeometry args={[0.24, 0.24, 0.1, 10]} /><meshStandardMaterial color="#8c1d1d" /></mesh>
          </group>
        ))}
        {/* Back shelf with bottles */}
        <mesh position={[1, 2.1, -3.8]}><boxGeometry args={[3.6, 0.08, 0.3]} /><meshStandardMaterial color={WOOD} /></mesh>
        <mesh position={[1, 2.75, -3.8]}><boxGeometry args={[3.6, 0.08, 0.3]} /><meshStandardMaterial color={WOOD} /></mesh>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} position={[-0.6 + (i % 6) * 0.62, i < 6 ? 2.33 : 2.98, -3.78]}>
            <boxGeometry args={[0.14, 0.38, 0.14]} />
            <meshStandardMaterial color={["#2f6", NEON, TRIM, "#e33", "#a6f", "#ff5"][i % 6]!} emissive={["#2f6", NEON, TRIM, "#e33", "#a6f", "#ff5"][i % 6]!} emissiveIntensity={0.35} transparent opacity={0.85} />
          </mesh>
        ))}
        {/* Wall neon "BIT" sign + pendant lamps + plant + rug */}
        <mesh position={[-3.88, 2.7, 1.2]} rotation-y={Math.PI / 2}><boxGeometry args={[1.6, 0.35, 0.04]} /><meshStandardMaterial color={TRIM} emissive={TRIM} emissiveIntensity={1.2} /></mesh>
        {[-1, 1, 3].map((x) => (
          <group key={x} position={[x, 3.4, -2.6]}>
            <mesh position-y={0.4}><boxGeometry args={[0.02, 0.8, 0.02]} /><meshBasicMaterial color="#111" /></mesh>
            <mesh><coneGeometry args={[0.22, 0.2, 8, 1, true]} /><meshStandardMaterial color="#222" emissive="#ffb060" emissiveIntensity={0.6} side={2} /></mesh>
          </group>
        ))}
        <group position={[3.3, 0, -3.3]}>
          <mesh position-y={0.25}><cylinderGeometry args={[0.25, 0.2, 0.5, 8]} /><meshStandardMaterial color="#8a4a2a" /></mesh>
          <mesh position-y={0.85}><icosahedronGeometry args={[0.45, 0]} /><meshStandardMaterial color="#2e7d32" flatShading /></mesh>
        </group>
        <mesh rotation-x={-Math.PI / 2} position={[-0.5, 0.011, 2.6]}><planeGeometry args={[2.6, 1.4]} /><meshStandardMaterial color="#3a1f4a" /></mesh>
        <Hot id="jukebox" {...hp} position={[-3.4, 0, -2.8]} rotation={[0, 0.6, 0]}><Jukebox playing={distracted} hot={hover === "jukebox"} /></Hot>
        <Hot id="hatch" {...hp} position={[1.4, 0.02, 1.4]}>
          <mesh position-y={falling ? -0.4 : 0.02} rotation-x={falling ? 0.9 : 0}><boxGeometry args={[1.2, 0.06, 1.2]} /><meshStandardMaterial color="#3b2a1a" emissive={TRIM} emissiveIntensity={hover === "hatch" ? 0.4 : 0.08} /></mesh>
        </Hot>
        <Hot id="door" {...hp} position={[3.98, 0, 2.6]} rotation={[0, -Math.PI / 2, 0]}>
          <mesh position={[-0.4, 1.1, 0]}><boxGeometry args={[0.75, 1.3, 0.08]} /><meshStandardMaterial color={WOOD} emissive={NEON} emissiveIntensity={hover === "door" ? 0.4 : 0.05} /></mesh>
          <mesh position={[0.4, 1.1, 0]}><boxGeometry args={[0.75, 1.3, 0.08]} /><meshStandardMaterial color={WOOD} emissive={NEON} emissiveIntensity={hover === "door" ? 0.4 : 0.05} /></mesh>
        </Hot>
        {/* Fainter than in the low-res rooms: at full sharpness the default haze reads as hard cubes. */}
        <CafeSmoke opacity={0.03} />
        <CafePatrons />
        <GearShelf room="cafe" position={[-3.75, 2.2, 0.8]} rotation={Math.PI / 2} />
        <OnChainExhibit room="cafe" position={[2.6, 0, -2.4]} size={1.8} />
        {/* Booth TV on the side wall above Dabber's bench, inside the fixed camera frame */}
        <CafeStreamTV position={[-3.86, 1.9, 1.2]} rotationY={Math.PI / 2} width={1.5} />
      </SafeCanvas>
      <div role="group" aria-label="Room zoom" data-room-zoom className="absolute bottom-2 right-2 z-10 flex items-center gap-1 font-mono">
        <button type="button" aria-label="Zoom out" disabled={scale <= ROOM_ZOOM_MIN} onClick={() => step(1 / 1.5)} className={zoomBtn}>−</button>
        <button type="button" aria-label="Reset zoom" disabled={scale <= ROOM_ZOOM_MIN} onClick={() => setView({ s: 1, x: 0, y: 0 })} className="h-9 min-w-14 rounded border border-border bg-card/90 px-2 text-[11px] text-signal hover:border-signal disabled:opacity-60">{Math.round(scale * 100).toLocaleString("en-US")}%</button>
        <button type="button" aria-label="Zoom in" disabled={scale >= ROOM_ZOOM_MAX} onClick={() => step(1.5)} className={zoomBtn}>+</button>
      </div>
    </div>
  );
}
