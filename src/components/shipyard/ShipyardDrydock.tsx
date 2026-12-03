import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { OrbitControls, Grid, Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { SafeCanvas } from "@/components/game/SafeCanvas";
import { normalizeHull, type Hull } from "@/lib/shipyard";
import { hullLines, STATIONS, WATERLINES } from "@/lib/shipyard-lines";

const U = 30; // studio units for every LOA: big and small ships fill the frame
const NU = 96, NV = 40;

type Frame = { L: number; B: number; D: number; T: number; s: number; hb: (u: number, zr: number) => number };

/** Sheer: deck rises toward the bow and slightly at the stern. */
const sheer = (u: number, D: number) => D * (0.14 * Math.pow(Math.max(0, 2 * u - 1), 2) + 0.04 * Math.pow(Math.max(0, 1 - 2 * u), 2));
const pt = (f: Frame, u: number, zr: number, side: number) => {
  const y = zr * f.D + sheer(u, f.D) * zr;
  const rake = u > 0.85 ? Math.pow((u - 0.85) / 0.15, 2) * zr * f.D * 0.4 : 0; // raked stem
  return [(u - 0.5) * f.L + rake, y, side * (f.B / 2) * f.hb(u, zr)] as const;
};

function paint(h: Hull) {
  const top = h.masts > 0 ? "#5b3b22" : h.loa < 40 ? "#e9e6df" : h.cb > 0.7 ? "#1f3a4f" : "#2a2f36";
  return { anti: new THREE.Color("#7c2622"), boot: new THREE.Color("#111214"), top: new THREE.Color(top) };
}

function hullGeometry(f: Frame, h: Hull) {
  const c = paint(h);
  const boot = Math.max(0.35 * f.s, f.D * 0.035);
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const colorAt = (y: number) => (y < f.T ? c.anti : y < f.T + boot ? c.boot : c.top);
  const push = (p: readonly [number, number, number]) => {
    pos.push(p[0], p[1], p[2]);
    const k = colorAt(p[1]);
    col.push(k.r, k.g, k.b);
  };
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) push(pt(f, i / NU, j / NV, side));
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NV; j++) {
        const a = base + i * (NV + 1) + j, b = a + NV + 1;
        if (side === 1) idx.push(a, b, a + 1, b, b + 1, a + 1);
        else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
  }
  // Transom: close the stern between port and starboard.
  const tb = pos.length / 3;
  for (let j = 0; j <= NV; j++) { push(pt(f, 0, j / NV, 1)); push(pt(f, 0, j / NV, -1)); }
  for (let j = 0; j < NV; j++) { const a = tb + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function deckGeometry(f: Frame) {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= NU; i++) {
    const a = pt(f, i / NU, 1, 1), b = pt(f, i / NU, 1, -1);
    pos.push(a[0], a[1] - 0.002, a[2] * 0.985, b[0], b[1] - 0.002, b[2] * 0.985);
    if (i < NU) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Lines plan: every station and waterline from the Vessel.js offset table, plus deck edge. */
function linesGeometry(f: Frame, d: number) {
  const seg: number[] = [], dwl: number[] = [];
  const line = (out: number[], pts: (readonly [number, number, number])[]) => {
    for (let i = 0; i < pts.length - 1; i++) out.push(...pts[i]!, ...pts[i + 1]!);
  };
  for (const side of [1, -1]) {
    for (const u of STATIONS) line(seg, Array.from({ length: NV + 1 }, (_, j) => pt(f, u, j / NV, side)));
    for (const zr of [...WATERLINES.filter((w) => w > 0), 1]) line(seg, Array.from({ length: NU + 1 }, (_, i) => pt(f, i / NU, zr, side)));
    line(dwl, Array.from({ length: NU + 1 }, (_, i) => pt(f, i / NU, d, side)));
  }
  const mk = (a: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); return g; };
  return { all: mk(seg), dwl: mk(dwl) };
}

function Superstructure({ f, h, bp }: { f: Frame; h: Hull; bp: boolean }) {
  const sail = h.masts > 0;
  const deckY = (u: number) => f.D + sheer(u, f.D);
  const u0 = h.bridgeAt;
  const x = (u0 - 0.5) * f.L;
  const halfW = (f.B / 2) * f.hb(u0, 1);
  const tierH = Math.max(2.6 * f.s, f.D * 0.16);
  const len = f.L * (sail ? 0.1 : h.cb > 0.7 ? 0.09 : 0.15);
  const white = bp ? undefined : "#e8e9e6";
  const mat = (c: string, rough = 0.55, metal = 0.1) => (bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color={c} roughness={rough} metalness={metal} />);
  const tiers = Array.from({ length: h.decks }, (_, i) => {
    const w = halfW * 2 * (0.86 - i * 0.07), l = len * (1 - i * 0.12);
    const y = deckY(u0) + (i + 0.5) * tierH;
    const top = i === h.decks - 1;
    return (
      <group key={i} position={[x, y, 0]}>
        <mesh castShadow><boxGeometry args={[l, tierH * 0.96, w]} />{mat(white ?? "#fff")}</mesh>
        {!bp && (
          <mesh position={[0, tierH * 0.12, 0]}>
            <boxGeometry args={[l * 1.004, tierH * 0.26, w * 1.01]} />
            <meshStandardMaterial color="#14202b" roughness={0.15} metalness={0.6} />
          </mesh>
        )}
        {top && !sail && (
          <mesh position={[l * 0.1, tierH * 0.42, 0]}><boxGeometry args={[l * 0.5, tierH * 0.12, halfW * 2 * 1.02]} />{mat("#dfe0dc")}</mesh>
        )}
      </group>
    );
  });
  const topY = deckY(u0) + h.decks * tierH;
  const funnelX = x - len * 0.7 * (u0 < 0.3 ? -0.2 : 1);
  return (
    <>
      {tiers}
      {!sail && h.decks > 0 && (
        <group position={[funnelX, deckY(u0), 0]}>
          <mesh position={[0, (h.decks + 1.2) * tierH * 0.5 + tierH * 0.6, 0]}>
            <cylinderGeometry args={[halfW * 0.22, halfW * 0.26, (h.decks + 1.2) * tierH, 20]} />{mat("#2a2c30", 0.6, 0.3)}
          </mesh>
          <mesh position={[0, (h.decks + 1.2) * tierH + tierH * 0.45, 0]}>
            <cylinderGeometry args={[halfW * 0.225, halfW * 0.225, tierH * 0.35, 20]} />{mat("#f7931a", 0.5)}
          </mesh>
        </group>
      )}
      {!sail && h.decks > 0 && (
        <mesh position={[x, topY + tierH * 1.1, 0]}><cylinderGeometry args={[f.s * 0.12, f.s * 0.18, tierH * 2.2, 8]} />{mat("#cfd2d4", 0.4, 0.6)}</mesh>
      )}
      {!sail && h.cb > 0.68 && f.L > 0 && h.loa > 90 &&
        Array.from({ length: 6 }, (_, i) => {
          const u = 0.22 + (i / 5) * 0.62;
          if (Math.abs(u - u0) < 0.1) return null;
          const w = (f.B / 2) * f.hb(u, 1) * 1.5;
          return <mesh key={i} position={[(u - 0.5) * f.L, deckY(u) + tierH * 0.15, 0]}><boxGeometry args={[f.L * 0.07, tierH * 0.3, w]} />{mat(i % 2 ? "#b8462e" : "#3a5f78", 0.7)}</mesh>;
        })}
    </>
  );
}

function Rig({ f, h, bp }: { f: Frame; h: Hull; bp: boolean }) {
  if (h.masts === 0) return null;
  const deckY = (u: number) => f.D + sheer(u, f.D);
  const square = h.cb >= 0.5;
  const wood = (c = "#7a5532") => (bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color={c} roughness={0.8} />);
  const canvas = bp ? <meshBasicMaterial color="#4fd8ff" wireframe side={THREE.DoubleSide} /> : <meshStandardMaterial color="#efe6cf" roughness={0.9} side={THREE.DoubleSide} />;
  return (
    <>
      {Array.from({ length: h.masts }, (_, i) => {
        const u = h.masts === 1 ? 0.58 : 0.25 + (i / (h.masts - 1)) * 0.5;
        const main = i === Math.floor(h.masts / 2);
        const mh = f.B * (square ? 2.6 : 3.2) * (main ? 1 : 0.85);
        const r = f.L * 0.0045;
        const yards = square ? [0.45, 0.68, 0.86] : [];
        return (
          <group key={i} position={[(u - 0.5) * f.L, deckY(u), 0]}>
            <mesh position={[0, mh / 2, 0]}><cylinderGeometry args={[r * 0.6, r, mh, 10]} />{wood()}</mesh>
            {square
              ? yards.map((y, k) => {
                  const w = f.B * (1.25 - k * 0.25);
                  const sh = mh * (k === 0 ? 0.22 : 0.17);
                  return (
                    <group key={k} position={[0, mh * y, 0]}>
                      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r * 0.4, r * 0.4, w, 6]} />{wood()}</mesh>
                      <mesh position={[r * 2, -sh / 2, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[w * 0.95, sh, 6, 4]} />{canvas}</mesh>
                    </group>
                  );
                })
              : (
                <mesh position={[-mh * 0.18, mh * 0.5, 0]}>
                  <shapeGeometry args={[new THREE.Shape([new THREE.Vector2(mh * 0.18, -mh * 0.42), new THREE.Vector2(-mh * 0.2, -mh * 0.42), new THREE.Vector2(mh * 0.17, mh * 0.45)])]} />
                  {canvas}
                </mesh>
              )}
          </group>
        );
      })}
      <mesh position={[f.L * 0.54, deckY(1) + f.D * 0.15, 0]} rotation={[0, 0, -1.25]}>
        <cylinderGeometry args={[f.L * 0.002, f.L * 0.004, f.L * 0.16, 8]} />{wood()}
      </mesh>
    </>
  );
}

function Appendages({ f, h, bp }: { f: Frame; h: Hull; bp: boolean }) {
  const steel = bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color="#7c2622" roughness={0.7} />;
  const bronze = bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color="#b08a3e" metalness={0.9} roughness={0.25} />;
  const rh = f.T * 0.75;
  return (
    <>
      <mesh position={[-f.L * 0.495, f.T * 0.5, 0]}><boxGeometry args={[f.L * 0.03, rh, f.L * 0.003 + 0.02]} />{steel}</mesh>
      {h.masts === 0 && (
        <group position={[-f.L * 0.46, f.T * 0.38, 0]} rotation={[0, 0, 0]}>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} rotation={[(k * Math.PI) / 2 + 0.3, 0, 0]} position={[0, 0, 0]}>
              <boxGeometry args={[f.T * 0.05, f.T * 0.32, f.T * 0.12]} />{bronze}
            </mesh>
          ))}
        </group>
      )}
    </>
  );
}

function Vessel({ hull, mode }: { hull: Hull; mode: "blueprint" | "solid" }) {
  const h = normalizeHull(hull);
  const key = [h.loa, h.beam, h.depth, h.draft, h.cb, h.keel].join("|");
  const { f, g, deck, lines } = useMemo(() => {
    const s = U / h.loa;
    const ln = hullLines(h);
    const f: Frame = { L: U, B: h.beam * s, D: h.depth * s, T: h.draft * s, s, hb: ln.halfBreadth };
    return { f, g: hullGeometry(f, h), deck: deckGeometry(f), lines: linesGeometry(f, h.draft / h.depth) };
  }, [key, h.masts, h.loa]); // eslint-disable-line react-hooks/exhaustive-deps
  const bob = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!bob.current) return;
    if (mode === "blueprint") { bob.current.rotation.set(0, 0, 0); return; }
    const t = clock.elapsedTime;
    bob.current.rotation.x = Math.sin(t * 0.55) * 0.012;
    bob.current.rotation.z = Math.sin(t * 0.37) * 0.004;
  });
  const bp = mode === "blueprint";
  const deckColor = h.masts > 0 || h.loa < 40 ? "#9a7a52" : "#4c5a52";
  return (
    <group ref={bob} position={[0, -f.T, 0]}>
      {bp ? (
        <>
          <lineSegments geometry={lines.all}><lineBasicMaterial color="#4fd8ff" transparent opacity={0.6} /></lineSegments>
          <lineSegments geometry={lines.dwl}><lineBasicMaterial color="#f7931a" /></lineSegments>
        </>
      ) : (
        <>
          <mesh geometry={g} castShadow><meshStandardMaterial vertexColors metalness={0.25} roughness={0.5} side={THREE.DoubleSide} /></mesh>
          <mesh geometry={deck}><meshStandardMaterial color={deckColor} roughness={0.85} side={THREE.DoubleSide} /></mesh>
        </>
      )}
      <Superstructure f={f} h={h} bp={bp} />
      <Rig f={f} h={h} bp={bp} />
      <Appendages f={f} h={h} bp={bp} />
    </group>
  );
}

export function ShipyardDrydock({ hull, mode }: { hull: Hull; mode: "blueprint" | "solid" }) {
  const bp = mode === "blueprint";
  return (
    <SafeCanvas
      className="h-full w-full"
      camera={{ position: [26, 12, 26], fov: 40 }}
      dpr={[1, 1.75]}
      fallback={<p className="font-mono text-xs text-muted-foreground">3D drydock needs WebGL. The specs and blueprint still work.</p>}
      onCreated={({ gl }) => gl.domElement.parentElement?.parentElement?.setAttribute("data-scene-ready", "true")}
    >
      <color attach="background" args={[bp ? "#061423" : "#9db4c4"]} />
      {!bp && <fog attach="fog" args={["#9db4c4", 60, 160]} />}
      <ambientLight intensity={bp ? 1 : 0.35} />
      <directionalLight position={[25, 30, 12]} intensity={2.2} color="#fff4e2" />
      <directionalLight position={[-20, 10, -15]} intensity={0.5} color="#9fd0ff" />
      {!bp && (
        <Environment resolution={64}>
          <Lightformer intensity={2} position={[0, 8, 0]} scale={[20, 20, 1]} rotation-x={Math.PI / 2} />
          <Lightformer intensity={1} color="#bfe0ff" position={[-10, 2, -2]} rotation-y={Math.PI / 2} scale={[30, 3, 1]} />
          <Lightformer intensity={0.8} color="#ffe2b8" position={[10, 2, 4]} rotation-y={-Math.PI / 2} scale={[30, 3, 1]} />
        </Environment>
      )}
      {bp ? (
        <Grid args={[80, 80]} position={[0, -0.01, 0]} cellColor="#0f3a5c" sectionColor="#2b7db0" sectionSize={5} cellSize={1} infiniteGrid fadeDistance={90} />
      ) : (
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[400, 400]} />
          <meshStandardMaterial color="#1f5a6e" transparent opacity={0.72} roughness={0.08} metalness={0.2} depthWrite={false} />
        </mesh>
      )}
      <Vessel hull={hull} mode={mode} />
      <OrbitControls enablePan makeDefault maxPolarAngle={Math.PI * 0.62} minDistance={10} maxDistance={90} />
    </SafeCanvas>
  );
}

export default ShipyardDrydock;
