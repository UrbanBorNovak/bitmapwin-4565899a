/** Isometric micro-district behind the homepage hero: three real inscribed Forge builds on dark parcel tiles, slowly turning. */
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useQuery } from "@tanstack/react-query";
import * as THREE from "three";
import { SafeCanvas } from "@/components/game/SafeCanvas";
import { ForgeBuild3D } from "@/components/game/ForgeBuild3D";
import { forgeDirectoryQuery } from "@/lib/builds";
import { blockSizeMapQuery } from "@/lib/block-bytes";
import { parcelTiles } from "@/lib/forge-parcels";
import { FORGE_SPAN } from "@/lib/voxel-populate";

const PARCEL_ORANGE = new THREE.Color("#f7931a");

/** The BITMAP's real transaction parcels in Bitcoin orange, on the same tile and scale as its voxel build. */
function OrangeParcels({ height, position }: { height: number; position: [number, number, number] }) {
  const sizes = useQuery({ ...blockSizeMapQuery(height), staleTime: Infinity });
  const tiles = useMemo(() => parcelTiles(sizes.data?.classes, FORGE_SPAN), [sizes.data]);
  const ref = useRef<THREE.InstancedMesh>(null);
  const k = PLOT / FORGE_SPAN;
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    tiles.forEach((t, i) => {
      const w = t.w * k, gap = Math.min(w * 0.12, 0.08);
      o.position.set((t.x + t.w / 2 - FORGE_SPAN / 2) * k, 0.03, (t.z + t.w / 2 - FORGE_SPAN / 2) * k);
      o.scale.set(Math.max(0.02, w - gap), 0.06, Math.max(0.02, w - gap));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [tiles, k]);
  if (!tiles.length) return null;
  return (
    <group position={position}>
      <instancedMesh key={tiles.length} ref={ref} args={[undefined, undefined, tiles.length]} raycast={() => null}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={PARCEL_ORANGE} emissive={PARCEL_ORANGE} emissiveIntensity={0.85} roughness={0.85} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

const SPIN = 0.05; // rad/s
const PLOT = 8; // world units per BITMAP plot (64 blocks × cell 5/40)

function Framing() {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    if (!(camera instanceof THREE.OrthographicCamera)) return;
    camera.zoom = Math.min(size.width / 38, size.height / 28);
    camera.lookAt(0, 3, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);
  return null;
}

function Turntable({ still, children }: { still: boolean; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, d) => {
    if (!still && g.current) g.current.rotation.y += Math.min(d, 0.05) * SPIN;
  });
  return <group ref={g} rotation={[0, -0.6, 0]}>{children}</group>;
}

function Plots({ ground }: { ground: string }) {
  const tiles = useMemo(() => {
    const out: { x: number; z: number; lit: number }[] = [];
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) out.push({ x, z, lit: (x * 7 + z * 13 + 50) % 5 });
    return out;
  }, []);
  return (
    <group>
      {tiles.map((t) => (
        <group key={`${t.x}:${t.z}`} position={[t.x * (PLOT + 0.4), -0.2, t.z * (PLOT + 0.4)]}>
          <mesh raycast={() => null}>
            <boxGeometry args={[PLOT, 0.4, PLOT]} />
            <meshStandardMaterial color={ground} roughness={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export default function HeroVoxelDiorama3D({ still = false }: { still?: boolean }) {
  const builds = useQuery(forgeDirectoryQuery());
  const palette = useMemo(() => {
    const style = getComputedStyle(document.documentElement);
    return { ground: style.getPropertyValue("--oasis-preview-ground").trim(), sun: style.getPropertyValue("--oasis-preview-sun").trim(), signal: style.getPropertyValue("--oasis-preview-signal").trim() };
  }, []);
  const towers = useMemo(() => {
    const seen = new Set<number>();
    return (builds.data ?? []).filter((b) => (seen.has(b.height) ? false : (seen.add(b.height), true))).slice(0, 3);
  }, [builds.data]);
  const spots: [number, number][] = [[0, 0], [-(PLOT + 0.4), PLOT + 0.4], [PLOT + 0.4, -(PLOT + 0.4)]];

  return (
    <SafeCanvas dpr={1} frameloop={still ? "demand" : "always"} orthographic camera={{ position: [45, 38, 45], zoom: 10, near: 0.1, far: 400 }} gl={{ powerPreference: "low-power", antialias: false, alpha: true }}
      onCreated={({ camera }) => camera.lookAt(0, 4, 0)}>
      <Framing />
      <ambientLight intensity={1.2} />
      <directionalLight position={[30, 50, 20]} intensity={1.3} color={palette.sun} />
      <pointLight position={[-20, 12, -10]} intensity={60} distance={60} color={palette.signal} />
      <Turntable still={still}>
        <Plots ground={palette.ground} />
        <Suspense fallback={null}>
          {towers.map((b, i) => {
            const spot = spots[i];
            return spot ? <group key={b.height}><OrangeParcels height={b.height} position={[spot[0], 0, spot[1]]} /><ForgeBuild3D height={b.height} cell={5} position={[spot[0], 0, spot[1]]} /></group> : null;
          })}
        </Suspense>
      </Turntable>
    </SafeCanvas>
  );
}
