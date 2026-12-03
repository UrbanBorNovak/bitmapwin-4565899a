import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import * as THREE from "three";
import { SafeCanvas } from "@/components/game/SafeCanvas";
import { normalizeHull, type Hull } from "@/lib/shipyard";

const U = 30; // studio units for every LOA: big and small ships fill the frame

/** Lofted half-hull surface mirrored to port. u = stern→bow, v = keel→deck. */
function hullGeometry(h: Hull) {
  const s = U / h.loa;
  const L = U, B = h.beam * s, D = h.depth * s;
  const NU = 48, NV = 14;
  const pos: number[] = [];
  const idx: number[] = [];
  const p = 1.2 + (h.cb - 0.35) * 9; // fuller block → flatter plan shape
  const k = Math.max(0.12, 1.1 - h.cb * 1.2); // fuller block → boxier section
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU;
      const x = (u - 0.5) * L;
      const t = Math.abs(2 * u - 1);
      const bowTaper = u > 0.5 ? 1 - Math.pow(t, p) : 1 - Math.pow(t, p + 2) * 0.55; // transom stern
      const sheer = D * (0.12 * Math.pow(Math.max(0, 2 * u - 1), 2) + 0.05 * Math.pow(Math.max(0, 1 - 2 * u), 2));
      for (let j = 0; j <= NV; j++) {
        const v = j / NV;
        let w = Math.pow(v, k);
        if (h.keel === "vee") w = Math.pow(v, k * 0.6 + 0.35);
        if (h.keel === "bulb" && u > 0.88) w = Math.max(w, 0.35 * Math.sin(Math.min(1, v * 3) * Math.PI));
        const z = side * (B / 2) * Math.max(0.0001, bowTaper) * w;
        pos.push(x, v * (D + sheer), z);
      }
    }
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NV; j++) {
        const a = base + i * (NV + 1) + j, b = a + NV + 1;
        if (side === 1) idx.push(a, b, a + 1, b, b + 1, a + 1);
        else idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return { g, L, B, D, T: h.draft * s };
}

function Vessel({ hull, mode }: { hull: Hull; mode: "blueprint" | "solid" }) {
  const h = normalizeHull(hull);
  const { g, L, B, D, T } = useMemo(() => hullGeometry(h), [h.loa, h.beam, h.depth, h.cb, h.keel, h.draft]); // eslint-disable-line react-hooks/exhaustive-deps
  const bob = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!bob.current || mode === "blueprint") return;
    bob.current.rotation.x = Math.sin(clock.elapsedTime * 0.6) * 0.015;
  });
  const bp = mode === "blueprint";
  const bx = (h.bridgeAt - 0.5) * L * 0.85;
  const deckW = B * 0.6;
  return (
    <group ref={bob} position={[0, -T, 0]}>
      <mesh geometry={g}>
        {bp ? <meshBasicMaterial color="#4fd8ff" wireframe transparent opacity={0.55} />
            : <meshStandardMaterial color="#1c232c" metalness={0.6} roughness={0.35} side={THREE.DoubleSide} />}
      </mesh>
      {!bp && (
        <mesh position={[0, T, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[L * 1.02, B * 1.02]} />
          <meshBasicMaterial color="#f7931a" transparent opacity={0.12} depthWrite={false} />
        </mesh>
      )}
      <mesh position={[0, D, 0]}>
        <boxGeometry args={[L * 0.86, D * 0.03, B * 0.7]} />
        {bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color="#6b5236" roughness={0.9} />}
      </mesh>
      {Array.from({ length: h.decks }, (_, i) => (
        <mesh key={i} position={[bx, D + (i + 0.5) * D * 0.28, 0]}>
          <boxGeometry args={[L * (0.16 - i * 0.022), D * 0.27, deckW * (1 - i * 0.12)]} />
          {bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color={i === h.decks - 1 ? "#f7931a" : "#d8dde3"} roughness={0.5} />}
        </mesh>
      ))}
      {Array.from({ length: h.masts }, (_, i) => {
        const mx = h.masts === 1 ? L * 0.08 : (i / (h.masts - 1) - 0.5) * L * 0.55;
        const mh = D * (2.2 + (i === Math.floor(h.masts / 2) ? 0.6 : 0));
        return (
          <group key={i} position={[mx, D, 0]}>
            <mesh position={[0, mh / 2, 0]}>
              <cylinderGeometry args={[L * 0.004, L * 0.006, mh, 8]} />
              {bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color="#8a6a42" />}
            </mesh>
            <mesh position={[0, mh * 0.55, 0]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[B * 0.9, mh * 0.6]} />
              {bp ? <meshBasicMaterial color="#4fd8ff" wireframe /> : <meshStandardMaterial color="#efe6d2" side={THREE.DoubleSide} />}
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function ShipyardDrydock({ hull, mode }: { hull: Hull; mode: "blueprint" | "solid" }) {
  const bp = mode === "blueprint";
  return (
    <SafeCanvas
      className="h-full w-full"
      camera={{ position: [26, 14, 26], fov: 40 }}
      dpr={[1, 1.75]}
      fallback={<p className="font-mono text-xs text-muted-foreground">3D drydock needs WebGL. The specs and blueprint still work.</p>}
      onCreated={({ gl }) => gl.domElement.parentElement?.parentElement?.setAttribute("data-scene-ready", "true")}
    >
      <color attach="background" args={[bp ? "#061423" : "#0b0f14"]} />
      <ambientLight intensity={bp ? 1 : 0.55} />
      <directionalLight position={[20, 30, 10]} intensity={1.6} />
      <directionalLight position={[-20, 10, -15]} intensity={0.5} color="#7fc8ff" />
      <Grid args={[80, 80]} position={[0, -0.01, 0]} cellColor={bp ? "#0f3a5c" : "#1e2833"} sectionColor={bp ? "#2b7db0" : "#f7931a"} sectionSize={5} cellSize={1} infiniteGrid fadeDistance={90} />
      {!bp && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[200, 200]} />
          <meshStandardMaterial color="#0e3448" transparent opacity={0.55} roughness={0.2} metalness={0.3} depthWrite={false} />
        </mesh>
      )}
      <Vessel hull={hull} mode={mode} />
      <OrbitControls enablePan makeDefault maxPolarAngle={Math.PI * 0.62} minDistance={10} maxDistance={90} />
    </SafeCanvas>
  );
}

export default ShipyardDrydock;
