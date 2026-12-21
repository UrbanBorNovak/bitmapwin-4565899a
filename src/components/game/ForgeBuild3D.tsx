/** Renders a BITMAP's inscribed Land Forge build on its land in the Oasis. */
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { WORLD_CELL, WORLD_GRID, cellX, cellZ } from "@/lib/player-state";
import { useQuery } from "@tanstack/react-query";
import { useQuality } from "@/graphics/QualityContext";
import { builtWorldQuery } from "@/lib/built-bitmaps";
import { farBuildsNear, FAR_BUILD_MAX, FAR_BUILD_REACH } from "@/lib/forge-far";
import { mergeSurfaceMeshes } from "@/lib/voxel-mesh-merge";
import * as THREE from "three";
import { forgeBuildQuery, forgeLandQuery } from "@/lib/forge";
import { asSpan, decodeBuild, FORGE_SPAN } from "@/lib/voxel-populate";
import { BLOCKS } from "@/lib/voxel-world";
import { mergeParcelBuilds } from "@/lib/forge-parcels";
import { setForgeCollision } from "@/lib/forge-collision";
import { groundY } from "@/lib/world-terrain";
import { requestVoxelMesh } from "@/lib/voxel-mesh-jobs";
import type { MeshResult, SurfaceMesh } from "@/lib/voxel-mesh";

const COLORS = Object.fromEntries(BLOCKS.map((b) => [b.id, new THREE.Color(b.top)]));
const GLOW_COLOR = new THREE.Color(BLOCKS.find(b => b.id === "glow")?.top);
const PALETTE = Object.fromEntries(BLOCKS.map(b => {
  const color = new THREE.Color(b.top);
  return [b.id, [color.r, color.g, color.b] as [number, number, number]];
}));
const noRaycast = () => {};
type Mat = "solid" | "glass" | "gold" | "glow";
const matOf = (k: string): Mat => (k === "glass" || k === "gold" || k === "glow" ? k : "solid");
type MeshStats = { height: number; blocks: number; cubeTriangles: number; surfaceTriangles: number; meshes: number; milliseconds: number };
const diagnostics = new Map<symbol, MeshStats>();
/** The BITMAP whose full build is on screen under the visitor; its far copy hides meanwhile. */
let nearDrawn: number | null = null;
declare global { interface Window { __bwForgeMeshStats?: () => MeshStats[] } }

function SurfaceLayer({ mesh }: { mesh: SurfaceMesh }) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(mesh.normals, 3));
    g.setAttribute("color", new THREE.BufferAttribute(mesh.colors, 3));
    g.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    g.computeBoundingSphere();
    return g;
  }, [mesh]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} castShadow={mesh.material !== "glass"} receiveShadow raycast={noRaycast}>
    {mesh.material === "glass" ? <meshStandardMaterial vertexColors transparent opacity={0.65} roughness={0.1} depthWrite={false} />
      : mesh.material === "gold" ? <meshStandardMaterial vertexColors metalness={0.85} roughness={0.25} />
      : mesh.material === "glow" ? <meshStandardMaterial vertexColors emissive={GLOW_COLOR} emissiveIntensity={2} roughness={0.6} toneMapped={false} />
      : <meshStandardMaterial vertexColors roughness={0.7} />}
  </mesh>;
}

function VoxelLayer({ mat, blocks, unit, span }: { mat: Mat; blocks: { dx: number; dy: number; dz: number; k: string }[]; unit: number; span: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    blocks.forEach((b, i) => {
      o.position.set((b.dx - span / 2) * unit, (b.dy + 0.5) * unit, (b.dz - span / 2) * unit);
      o.scale.setScalar(unit);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      const color = COLORS[b.k] ?? COLORS["stone"];
      if (color) m.setColorAt(i, color);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [blocks, unit, span]);
  const size = mat === "solid" ? 0.95 : 0.97;
  return (
    <instancedMesh key={blocks.length} ref={ref} args={[undefined, undefined, blocks.length]} castShadow={mat !== "glass"} receiveShadow raycast={noRaycast}>
      <boxGeometry args={[size, size, size]} />
      {mat === "glass" ? <meshStandardMaterial transparent opacity={0.65} roughness={0.1} depthWrite={false} />
        : mat === "gold" ? <meshStandardMaterial metalness={0.85} roughness={0.25} />
        : mat === "glow" ? <meshStandardMaterial emissive="#ffd27a" emissiveIntensity={2} roughness={0.6} toneMapped={false} />
        : <meshStandardMaterial roughness={0.7} />}
    </instancedMesh>
  );
}

export const ForgeBuild3D = memo(function ForgeBuild3D({ height, position, cell, walkable = false }: { height: number; position: [number, number, number]; cell: number; walkable?: boolean }) {
  const { data } = useQuery(forgeBuildQuery(height));
  const { data: land } = useQuery(forgeLandQuery(height));
  // Parcel holders' builds override the district build inside their own tile.
  // XL (128³) builds draw at half block size so they cover the same land as a 64³ build.
  const span = asSpan(data?.span);
  const f = span / FORGE_SPAN;
  const blocks = useMemo(() => {
    const base = data?.data ? decodeBuild(data.data, span) : [];
    const parcels = land?.parcels ?? [];
    return mergeParcelBuilds(base, parcels.map((p) => ({ ...p, blocks: decodeBuild(p.data) })), f);
  }, [data, land, span, f]);
  const unit = cell / 40 / f;
  const [surface, setSurface] = useState<{ source: typeof blocks; result: MeshResult | null } | null>(null);
  useEffect(() => {
    if (!blocks.length) return;
    const token = Symbol("forge-mesh");
    const started = performance.now();
    const cancel = requestVoxelMesh(blocks, span, PALETTE, result => {
      // Chunks stream in one by one; the finished build is one draw per material.
      setSurface({ source: blocks, result: result ? { ...result, meshes: mergeSurfaceMeshes(result.meshes) } : null });
      if (import.meta.env.DEV && result) {
        diagnostics.set(token, { height, blocks: result.blocks, cubeTriangles: result.blocks * 12,
          surfaceTriangles: result.quads * 2, meshes: result.meshes.length, milliseconds: performance.now() - started });
        window.__bwForgeMeshStats = () => [...diagnostics.values()];
      }
    }, chunk => {
      setSurface(previous => ({ source: blocks, result: {
        meshes: [...(previous?.source === blocks ? previous.result?.meshes ?? [] : []), ...chunk.meshes],
        blocks: (previous?.source === blocks ? previous.result?.blocks ?? 0 : 0) + chunk.blocks,
        quads: (previous?.source === blocks ? previous.result?.quads ?? 0 : 0) + chunk.quads,
      } }));
    });
    return () => { cancel(); diagnostics.delete(token); };
  }, [blocks, span, height]);
  const [px, py, pz] = position;
  useEffect(() => {
    if (!walkable) return;
    setForgeCollision(blocks, [px, py, pz], unit, span);
    return () => setForgeCollision(null);
  }, [walkable, blocks, px, py, pz, unit, span]);
  const groups = useMemo(() => {
    const g: Record<Mat, typeof blocks> = { solid: [], glass: [], gold: [], glow: [] };
    for (const b of blocks) g[matOf(b.k)].push(b);
    return g;
  }, [blocks]);
  const shown = blocks.length > 0 && surface?.source === blocks;
  useEffect(() => {
    if (!walkable || !shown) return;
    nearDrawn = height;
    return () => { if (nearDrawn === height) nearDrawn = null; };
  }, [walkable, shown, height]);
  if (!shown || !surface) return null;
  return (
    <group position={position}>
      {surface.result
        ? <group scale={unit}>{surface.result.meshes.map((mesh, i) => <SurfaceLayer key={`${i}:${mesh.material}`} mesh={mesh} />)}</group>
        : (Object.keys(groups) as Mat[]).map((k) => groups[k].length ? <VoxelLayer key={k} mat={k} blocks={groups[k]} unit={unit} span={span} /> : null)}
    </group>
  );
});

/** Shows the inscribed build of the BITMAP the walker stands on (checked at most once per BITMAP). */
export function ForgeNearby({ pose, surface }: { pose: import("react").MutableRefObject<import("@/lib/player-state").PlayerState>; surface: (x: number, z: number) => number }) {
  const [h, setH] = useState<number | null>(null);
  useFrame(() => {
    const now = pose.current.height;
    if (Number.isInteger(now) && now !== h) setH(now);
  });
  if (h === null) return null;
  const x = cellX(h % WORLD_GRID), z = cellZ(Math.floor(h / WORLD_GRID));
  // Base the build on bare land, not on its own blocks (surface includes the build).
  return <ForgeBuild3D height={h} position={[x, groundY(x, z), z]} cell={WORLD_CELL} walkable />;
}

/** Far builds keep most of their colour in the haze so they still read on the horizon. */
const FAR_MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true });
FAR_MATERIAL.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>",
    "#ifdef USE_FOG\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * 0.55);\n#endif");
};
FAR_MATERIAL.customProgramCacheKey = () => "forge-far";

/** One inscribed build as a single mesh: no shadows, no collisions, no parcel overrides until you arrive. */
const FarBuild = memo(function FarBuild({ height }: { height: number }) {
  const { data } = useQuery(forgeBuildQuery(height));
  const span = asSpan(data?.span);
  const blocks = useMemo(() => (data?.data ? decodeBuild(data.data, span) : []), [data, span]);
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  useEffect(() => {
    if (!blocks.length) return;
    let made: THREE.BufferGeometry | null = null;
    const cancel = requestVoxelMesh(blocks, span, PALETTE, (result) => {
      const mesh = result ? mergeSurfaceMeshes(result.meshes, true)[0] : undefined;
      if (!mesh) return;
      made = new THREE.BufferGeometry();
      made.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
      made.setAttribute("normal", new THREE.BufferAttribute(mesh.normals, 3));
      made.setAttribute("color", new THREE.BufferAttribute(mesh.colors, 3));
      made.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
      made.computeBoundingSphere();
      setGeometry(made);
    });
    return () => { cancel(); made?.dispose(); setGeometry(null); };
  }, [blocks, span]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => { if (ref.current) ref.current.visible = nearDrawn !== height; });
  if (!geometry) return null;
  const x = cellX(height % WORLD_GRID), z = cellZ(Math.floor(height / WORLD_GRID));
  return <mesh ref={ref} name={`far-build-${height}`} geometry={geometry} material={FAR_MATERIAL} position={[x, groundY(x, z), z]} scale={WORLD_CELL / 40 / (span / FORGE_SPAN)} raycast={noRaycast} />;
});

/** Draws the nearest inscribed builds around the visitor so they are seen long before arriving. */
export function ForgeFar({ pose }: { pose: import("react").MutableRefObject<import("@/lib/player-state").PlayerState> }) {
  const { quality } = useQuality();
  const low = quality.resolved === "low";
  const built = useQuery(builtWorldQuery());
  const heights = useMemo(() => (built.data?.built ?? []).filter((b) => b.sources.includes("forge")).map((b) => b.height), [built.data]);
  const [near, setNear] = useState<number[]>([]);
  const next = useRef(0);
  useEffect(() => { next.current = 0; }, [heights, low]);
  useFrame(() => {
    const now = performance.now();
    if (now < next.current) return;
    next.current = now + 500;
    const list = farBuildsNear(heights, pose.current.x, pose.current.z, low ? FAR_BUILD_REACH / 2 : FAR_BUILD_REACH, low ? FAR_BUILD_MAX / 2 : FAR_BUILD_MAX);
    setNear((previous) => (previous.length === list.length && previous.every((h, i) => h === list[i]) ? previous : list));
  });
  return <>{near.map((height) => <FarBuild key={height} height={height} />)}</>;
}
