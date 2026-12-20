/** Isometric land behind the homepage hero, cut to Slovenia's real border: three real inscribed Forge builds, summoned Guardians and the Guardians' December scene stand inside it on BITMAP parcel tiles, north up, gently swaying. */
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
import { adventDay, adventVoxels, BUILD_PLOTS, GUARDIAN_PLOTS, LAND_PITCHES, onHeroLand } from "@/lib/advent-voxels";
import { SLOVENIA_OUTLINE } from "@/lib/slovenia-outline";

const PARCEL_ORANGE = new THREE.Color("#f7931a");

/** The BITMAP's real transaction parcels in Bitcoin orange, on the same tile and scale as its voxel build. */
function OrangeParcels({ height, position, clip = false }: { height: number; position: [number, number, number]; clip?: boolean }) {
  const sizes = useQuery({ ...blockSizeMapQuery(height), staleTime: Infinity });
  const k = PLOT / FORGE_SPAN;
  const px = position[0], pz = position[2];
  // Open land keeps only the parcels that lie wholly inside the border and clear of a build's own plot.
  const tiles = useMemo(() => {
    const all = parcelTiles(sizes.data?.classes, FORGE_SPAN);
    if (!clip) return all;
    return all.filter((t) => {
      const h = (t.w * k) / 2, x = px + (t.x + t.w / 2 - FORGE_SPAN / 2) * k, z = pz + (t.z + t.w / 2 - FORGE_SPAN / 2) * k;
      if (BUILD_PLOTS.some((b) => Math.abs(x - b[0] * PITCH) < PLOT / 2 + 0.2 + h && Math.abs(z - b[1] * PITCH) < PLOT / 2 + 0.2 + h)) return false;
      return [-1, 1].every((a) => [-1, 1].every((c) => onHeroLand((x + a * h) / PITCH, (z + c * h) / PITCH)));
    });
  }, [sizes.data, clip, k, px, pz]);
  const ref = useRef<THREE.InstancedMesh>(null);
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

const PLOT = 6.6; // world units per BITMAP plot
const PITCH = PLOT + 0.4; // distance between plot centres
const LAND = LAND_PITCHES * PITCH; // width of the country, west to east
const BUILD_CELL = (PLOT * 40) / FORGE_SPAN; // ForgeBuild3D cell size that makes a 64-block build one plot wide
const NORTH_UP = Math.PI / 4; // turns the land so north points away from the fixed camera
const SWAY = 0.2, SWAY_SPEED = 0.16; // rad, rad/s: the map rocks instead of spinning so the country stays readable

/** Land cells that touch the country: the Guardians' own cells first, then the rest from the middle outwards. */
const LAND_CELLS: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  for (let x = -4; x <= 4; x++) for (let z = -3; z <= 3; z++) {
    let hit = false;
    for (let a = -2; a <= 2 && !hit; a++) for (let c = -2; c <= 2 && !hit; c++) hit = onHeroLand(x + a * 0.22, z + c * 0.22);
    if (hit) out.push([x, z]);
  }
  const own = (c: readonly [number, number]) => GUARDIAN_PLOTS.findIndex((g) => Math.round(g[0]) === c[0] && Math.round(g[1]) === c[1]);
  const rank = (c: readonly [number, number]) => (own(c) >= 0 ? own(c) - 10 : Math.hypot(c[0], c[1]));
  return out.sort((a, b) => rank(a) - rank(b)).slice(0, 16);
})();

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
    }, day, clock.elapsedTime, PITCH, PLOT, LAND * 0.4);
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
          <group key={g.height} position={[p[0] * PITCH, 0.06, p[1] * PITCH]} scale={2.6 * (PLOT / 8)}>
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
    camera.zoom = Math.min(size.width / 52, size.height / 30);
    camera.lookAt(0, 2, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, invalidate]);
  return null;
}

function Turntable({ still, children }: { still: boolean; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, d) => {
    if (still || !g.current) return;
    t.current += Math.min(d, 0.05);
    g.current.rotation.y = NORTH_UP + Math.sin(t.current * SWAY_SPEED) * SWAY;
  });
  return <group ref={g} rotation={[0, NORTH_UP, 0]}>{children}</group>;
}

/** The ground: one slab cut to Slovenia's border, with the border drawn as a lit line. */
function Country({ ground, rim }: { ground: string; rim: string }) {
  const { slab, line } = useMemo(() => {
    const shape = new THREE.Shape(SLOVENIA_OUTLINE.map(([x, z]) => new THREE.Vector2(x * LAND, -z * LAND)));
    const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: false });
    slab.rotateX(-Math.PI / 2);
    slab.translate(0, -0.6, 0);
    const line = new THREE.BufferGeometry().setFromPoints(SLOVENIA_OUTLINE.map(([x, z]) => new THREE.Vector3(x * LAND, 0.02, z * LAND)));
    return { slab, line };
  }, []);
  useEffect(() => () => { slab.dispose(); line.dispose(); }, [slab, line]);
  return (
    <group>
      <mesh geometry={slab} raycast={() => null}>
        <meshStandardMaterial color={ground} roughness={0.85} />
      </mesh>
      <lineLoop geometry={line} raycast={() => null}>
        <lineBasicMaterial color={rim} toneMapped={false} />
      </lineLoop>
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
  const spots = BUILD_PLOTS.map((p) => [p[0] * PITCH, p[1] * PITCH] as const);
  const guardians = useGuardianPicks();
  // The rest of the country shows the real parcels of one BITMAP per cell: the Guardian standing there, then the next summoned Guardians' BITMAPs.
  const lands = useMemo(() => {
    const used = new Set(towers.map((b) => b.height));
    const free = guardians.filter((g) => !used.has(g.height));
    return LAND_CELLS.map((p, i) => ({ plot: p, height: free[i]?.height })).filter((l): l is { plot: readonly [number, number]; height: number } => l.height != null);
  }, [guardians, towers]);

  return (
    <SafeCanvas dpr={1} frameloop={still ? "demand" : "always"} orthographic camera={{ position: [45, 38, 45], zoom: 10, near: 0.1, far: 400 }} gl={{ powerPreference: "low-power", antialias: false, alpha: true }}
      onCreated={({ camera }) => camera.lookAt(0, 2, 0)}>
      <Framing />
      <ambientLight intensity={1.2} />
      <directionalLight position={[30, 50, 20]} intensity={1.3} color={palette.sun} />
      <pointLight position={[-20, 12, -10]} intensity={60} distance={60} color={palette.signal} />
      <Turntable still={still}>
        <Country ground={palette.ground} rim={palette.signal} />
        <Sentinels />
        {lands.map((l) => <OrangeParcels key={`land-${l.plot[0]}:${l.plot[1]}`} clip height={l.height} position={[l.plot[0] * PITCH, 0, l.plot[1] * PITCH]} />)}
        {day > 0 && <Festive day={day} />}
        <Suspense fallback={null}>
          {towers.map((b, i) => {
            const spot = spots[i];
            return spot ? <group key={b.height}><OrangeParcels height={b.height} position={[spot[0], 0, spot[1]]} /><ForgeBuild3D height={b.height} cell={BUILD_CELL} position={[spot[0], 0, spot[1]]} /></group> : null;
          })}
        </Suspense>
      </Turntable>
    </SafeCanvas>
  );
}
