/** Isometric micro-district behind the homepage hero: three real inscribed Forge builds on dark parcel tiles, summoned Guardians on the free plots and the Guardians' December scene, slowly turning. */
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
import { GuardianBody } from "@/components/bitmon/GuardianBody";
import { allGuardiansQuery } from "@/lib/bitmon-queries";
import { adventDay, adventVoxels, GUARDIAN_PLOTS, TREE_PLOTS } from "@/lib/advent-voxels";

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

const FESTIVE_MAX = 520;

/** The Guardians' own December scene (same UTC-day schedule), drawn as one instanced voxel mesh. */
function Festive({ day }: { day: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const tools = useMemo(() => ({ o: new THREE.Object3D(), c: new THREE.Color(), w: new THREE.Color(1, 1, 1) }), []);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    let n = 0;
    const { o, c, w } = tools;
    adventVoxels((x, y, z, sx, sy, sz, color, glow) => {
      if (n >= FESTIVE_MAX) return;
      o.position.set(x, y, z);
      o.scale.set(Math.max(0.01, sx), Math.max(0.01, sy), Math.max(0.01, sz));
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      c.set(color);
      if (glow > 0) c.lerp(w, Math.min(0.45, glow * 0.18));
      m.setColorAt(n, c);
      n++;
    }, day, clock.elapsedTime, PLOT + 0.4, PLOT);
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, FESTIVE_MAX]} frustumCulled={false} raycast={() => null}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.6} metalness={0.1} />
    </instancedMesh>
  );
}

/** Plots that carry neither a build nor a Guardian; they show the land of the next summoned Guardians' BITMAPs. */
const OPEN_PLOTS: readonly (readonly [number, number])[] = [...TREE_PLOTS, [0, -1]];

/** Real summoned Guardians, inscribed first; the first three stand on the district, the rest only lend their BITMAP's land. */
function useGuardianPicks() {
  const all = useQuery({ ...allGuardiansQuery(), refetchInterval: false as const, refetchOnWindowFocus: false });
  return useMemo(() => {
    const seen = new Set<number>();
    return [...(all.data ?? [])].sort((a, b) => Number(!!b.inscriptionId) - Number(!!a.inscriptionId)).filter((g) => (seen.has(g.height) ? false : (seen.add(g.height), true)));
  }, [all.data]);
}

/** Up to three real summoned Guardians (inscribed first) standing on plots without a build. */
function Sentinels() {
  const picks = useGuardianPicks().slice(0, GUARDIAN_PLOTS.length);
  return (
    <>
      {picks.map((g, i) => {
        const p = GUARDIAN_PLOTS[i];
        return p ? (
          <group key={g.height} position={[p[0] * (PLOT + 0.4), 0, p[1] * (PLOT + 0.4)]} rotation={[0, Math.PI / 4, 0]} scale={2.6}>
            <Suspense fallback={null}>
              <GuardianBody species={g.species} rarity={g.rarity} body={g.body} accent={g.accent} height={g.height} inscribed={!!g.inscriptionId} />
            </Suspense>
          </group>
        ) : null;
      })}
    </>
  );
}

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
  const day = useMemo(() => adventDay(new Date(), window.location.search), []);
  const spots: [number, number][] = [[0, 0], [-(PLOT + 0.4), PLOT + 0.4], [PLOT + 0.4, -(PLOT + 0.4)]];
  const guardians = useGuardianPicks();
  // Every remaining plot shows the real parcels of one BITMAP: the Guardian standing on it, then the next summoned Guardians' BITMAPs.
  const lands = useMemo(() => {
    const used = new Set(towers.map((b) => b.height));
    const free = guardians.filter((g) => !used.has(g.height));
    return [...GUARDIAN_PLOTS, ...OPEN_PLOTS].map((p, i) => ({ plot: p, height: free[i]?.height })).filter((l): l is { plot: readonly [number, number]; height: number } => l.height != null);
  }, [guardians, towers]);

  return (
    <SafeCanvas dpr={1} frameloop={still ? "demand" : "always"} orthographic camera={{ position: [45, 38, 45], zoom: 10, near: 0.1, far: 400 }} gl={{ powerPreference: "low-power", antialias: false, alpha: true }}
      onCreated={({ camera }) => camera.lookAt(0, 4, 0)}>
      <Framing />
      <ambientLight intensity={1.2} />
      <directionalLight position={[30, 50, 20]} intensity={1.3} color={palette.sun} />
      <pointLight position={[-20, 12, -10]} intensity={60} distance={60} color={palette.signal} />
      <Turntable still={still}>
        <Plots ground={palette.ground} />
        <Sentinels />
        {lands.map((l) => <OrangeParcels key={`land-${l.plot[0]}:${l.plot[1]}`} height={l.height} position={[l.plot[0] * (PLOT + 0.4), 0, l.plot[1] * (PLOT + 0.4)]} />)}
        {day > 0 && <Festive day={day} />}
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
