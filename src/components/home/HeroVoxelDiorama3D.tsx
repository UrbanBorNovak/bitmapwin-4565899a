/** Isometric land behind the homepage hero, cut to Slovenia's real border and raised on its real relief: three real inscribed Forge builds, summoned Guardians and the Guardians' December scene stand inside it on BITMAP parcel tiles, north up, gently swaying. */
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
import { SLOVENIA_DEPTH, SLOVENIA_OUTLINE } from "@/lib/slovenia-outline";
import { heroRise } from "@/lib/hero-land";
import { HERO_MAX_STEPS, heroDpr, heroPreviewQuality, heroRunsLate, type HeroPreviewQuality } from "@/lib/hero-preview-quality";
import { isLimitedHardware } from "@/graphics/quality";

const PARCEL_ORANGE = new THREE.Color("#f7931a");

/** The BITMAP's real transaction parcels in Bitcoin orange, on the same tile and scale as its voxel build. */
function OrangeParcels({ height, position, clip = false }: { height: number; position: [number, number, number]; clip?: boolean }) {
  const sizes = useQuery({ ...blockSizeMapQuery(height), staleTime: Infinity });
  const k = PLOT / FORGE_SPAN;
  const px = position[0], py = position[1], pz = position[2];
  // Open land keeps only the parcels that lie wholly inside the border and clear of a build's own plot.
  const tiles = useMemo(() => {
    const all = parcelTiles(sizes.data?.classes, FORGE_SPAN);
    if (!clip) return all;
    return all.filter((t) => {
      const h = (t.w * k) / 2, x = px + (t.x + t.w / 2 - FORGE_SPAN / 2) * k, z = pz + (t.z + t.w / 2 - FORGE_SPAN / 2) * k;
      if (BUILD_PLOTS.some((b) => Math.abs(x - b[0] * PITCH) < PLOT / 2 + 0.2 + h && Math.abs(z - b[1] * PITCH) < PLOT / 2 + 0.2 + h)) return false;
      if (![-1, 1].every((a) => [-1, 1].every((c) => onHeroLand((x + a * h) / PITCH, (z + c * h) / PITCH)))) return false;
      // Parcels settle in the valleys and basins; steep or high ground stays bare mountain.
      const ys = [-1, 1].flatMap((a) => [-1, 1].map((c) => landY(x + a * h, z + c * h)));
      return Math.max(...ys) < RISE * PARCEL_LINE && Math.max(...ys) - Math.min(...ys) < 0.22;
    });
  }, [sizes.data, clip, k, px, pz]);
  // One merged mesh per field: every tile is a single top face, and only tiles that step up a slope get side faces.
  const geometry = useMemo(() => {
    const pos: number[] = [], nor: number[] = [], idx: number[] = [];
    const quad = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, nx: number, ny: number, nz: number) => {
      const n = pos.length / 3;
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
      for (let i = 0; i < 4; i++) nor.push(nx, ny, nz);
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    for (const t of tiles) {
      const w = t.w * k, gap = Math.min(w * 0.12, 0.08), h = Math.max(0.02, w - gap) / 2;
      const lx = (t.x + t.w / 2 - FORGE_SPAN / 2) * k, lz = (t.z + t.w / 2 - FORGE_SPAN / 2) * k;
      let lo = 0, hi = 0;
      if (clip) {
        lo = Infinity; hi = -Infinity;
        for (const a of [-1, 1]) for (const c of [-1, 1]) { const y = landY(px + lx + a * w / 2, pz + lz + c * w / 2) - py; lo = Math.min(lo, y); hi = Math.max(hi, y); }
      }
      const y = hi + 0.06;
      quad(lx - h, y, lz - h, lx - h, y, lz + h, lx + h, y, lz + h, lx + h, y, lz - h, 0, 1, 0);
      if (hi - lo < 0.03) continue;
      quad(lx - h, lo, lz + h, lx + h, lo, lz + h, lx + h, y, lz + h, lx - h, y, lz + h, 0, 0, 1);
      quad(lx + h, lo, lz - h, lx - h, lo, lz - h, lx - h, y, lz - h, lx + h, y, lz - h, 0, 0, -1);
      quad(lx + h, lo, lz + h, lx + h, lo, lz - h, lx + h, y, lz - h, lx + h, y, lz + h, 1, 0, 0);
      quad(lx - h, lo, lz - h, lx - h, lo, lz + h, lx - h, y, lz + h, lx - h, y, lz - h, -1, 0, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  }, [tiles, k, clip, px, py, pz]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (!tiles.length) return null;
  return (
    <mesh name="parcels" position={position} geometry={geometry} raycast={() => null}>
      <meshStandardMaterial color={PARCEL_ORANGE} emissive={PARCEL_ORANGE} emissiveIntensity={0.85} roughness={0.85} toneMapped={false} />
    </mesh>
  );
}

const PLOT = 6.6; // world units per BITMAP plot
const PITCH = PLOT + 0.4; // distance between plot centres
const LAND = LAND_PITCHES * PITCH; // width of the country, west to east
const BUILD_CELL = (PLOT * 40) / FORGE_SPAN; // ForgeBuild3D cell size that makes a 64-block build one plot wide
const NORTH_UP = Math.PI / 4; // turns the land so north points away from the fixed camera
const SWAY = 0.2, SWAY_SPEED = 0.16; // rad, rad/s: the map rocks instead of spinning so the country stays readable
const RISE = 7.5; // world units of the highest measurable ground: real heights, exaggerated so the Alps read at this size
const BASE = -0.6; // underside of the land
const PARCEL_LINE = 0.24; // rise above which open land carries no parcel tiles (about 780 m)

/** Ground height at a world point of the land (level under every build, Guardian and tree). */
function landY(x: number, z: number) { return heroRise(x / PITCH, z / PITCH) * RISE; }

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
      o.position.set(x, y + landY(x, z), z);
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
    <instancedMesh name="festive" ref={ref} args={[undefined, undefined, FESTIVE_MAX]} frustumCulled={false} raycast={() => null}>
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
          <group name="guardian" key={g.height} position={[p[0] * PITCH, landY(p[0] * PITCH, p[1] * PITCH) + 0.06, p[1] * PITCH]} scale={2.6 * (PLOT / 8)}>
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

const LOW = new THREE.Color("#27392d"), FOREST = new THREE.Color("#4f7a50"), ROCK = new THREE.Color("#8a8d86"), SNOW = new THREE.Color("#f2f6fa"), CLIFF = new THREE.Color("#141d17");

/** Ground colour by height: valley floor, forest, bare rock, then snow on the high Alps. */
function tint(rise: number, out: THREE.Color) {
  if (rise < 0.18) return out.copy(LOW).lerp(FOREST, rise / 0.18);
  if (rise < 0.38) return out.copy(FOREST).lerp(ROCK, (rise - 0.18) / 0.2);
  return out.copy(ROCK).lerp(SNOW, Math.min(1, (rise - 0.38) / 0.12));
}

/** The ground: Slovenia's real relief cut to its border, with a cliff edge and the border drawn as a lit line. */
function Country({ ground, rim, cols, maskWidth }: { ground: string; rim: string; cols: number; maskWidth: number }) {
  const { top, wall, line, mask } = useMemo(() => {
    const depth = SLOVENIA_DEPTH * LAND;
    // The relief as a fine grid over the border's bounding box; the mask below cuts it to the exact border.
    const nx = cols, nz = Math.round(nx * SLOVENIA_DEPTH);
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3), col = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2);
    const c = new THREE.Color();
    LOW.set(ground);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const n = j * (nx + 1) + i, x = (i / nx - 0.5) * LAND, z = (j / nz - 0.5) * depth, rise = heroRise(x / PITCH, z / PITCH);
      pos.set([x, rise * RISE, z], n * 3);
      tint(rise, c);
      col.set([c.r, c.g, c.b], n * 3);
      uv.set([i / nx, 1 - j / nz], n * 2);
    }
    const index: number[] = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1;
      index.push(a, d, b, b, d, e);
    }
    const top = new THREE.BufferGeometry();
    top.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    top.setAttribute("color", new THREE.BufferAttribute(col, 3));
    top.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    top.setIndex(index);
    top.computeVertexNormals();

    // The border, subdivided so the cliff top and the lit line follow the ground.
    const edge: THREE.Vector3[] = [];
    SLOVENIA_OUTLINE.forEach(([x0, z0], i) => {
      const next = SLOVENIA_OUTLINE[(i + 1) % SLOVENIA_OUTLINE.length] ?? [x0, z0];
      const ax = x0 * LAND, az = z0 * LAND, bx = next[0] * LAND, bz = next[1] * LAND;
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25));
      for (let s = 0; s < steps; s++) { const x = ax + ((bx - ax) * s) / steps, z = az + ((bz - az) * s) / steps; edge.push(new THREE.Vector3(x, landY(x, z), z)); }
    });
    const w: number[] = [];
    edge.forEach((p, i) => {
      const q = edge[(i + 1) % edge.length] ?? p;
      w.push(p.x, p.y, p.z, p.x, BASE, p.z, q.x, q.y, q.z, q.x, q.y, q.z, p.x, BASE, p.z, q.x, BASE, q.z);
    });
    const wall = new THREE.BufferGeometry();
    wall.setAttribute("position", new THREE.Float32BufferAttribute(w, 3));
    wall.computeVertexNormals();
    const line = new THREE.BufferGeometry().setFromPoints(edge.map((p) => new THREE.Vector3(p.x, p.y + 0.04, p.z)));

    const canvas = document.createElement("canvas");
    canvas.width = maskWidth; canvas.height = Math.round(maskWidth * SLOVENIA_DEPTH);
    const g = canvas.getContext("2d");
    if (g) {
      g.fillStyle = "#000"; g.fillRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = "#fff"; g.beginPath();
      SLOVENIA_OUTLINE.forEach(([x, z], i) => { const u = (x + 0.5) * canvas.width, v = (z / SLOVENIA_DEPTH + 0.5) * canvas.height; if (i) g.lineTo(u, v); else g.moveTo(u, v); });
      g.closePath(); g.fill();
    }
    const mask = new THREE.CanvasTexture(canvas);
    mask.anisotropy = 4;
    return { top, wall, line, mask };
  }, [ground, cols, maskWidth]);
  useEffect(() => () => { top.dispose(); wall.dispose(); line.dispose(); mask.dispose(); }, [top, wall, line, mask]);
  return (
    <group name="land">
      <mesh geometry={top} raycast={() => null}>
        <meshStandardMaterial vertexColors alphaMap={mask} alphaTest={0.5} alphaToCoverage roughness={0.92} />
      </mesh>
      <mesh geometry={wall} raycast={() => null}>
        <meshStandardMaterial color={CLIFF} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <lineLoop geometry={line} raycast={() => null}>
        <lineBasicMaterial color={rim} toneMapped={false} />
      </lineLoop>
    </group>
  );
}

/** Last frame's draw work, for the development-only window.__bwHeroStats(). */
const heroStats = { calls: 0, triangles: 0, dpr: 1, steps: 0, fps: 0, pace: 0 };

let heroScene: THREE.Scene | null = null;
/** Triangles per drawn part, largest first (development only). */
function heroParts() {
  const out: Record<string, number> = {};
  heroScene?.traverseVisible((o) => {
    const m = o as THREE.Mesh & { count?: number; isInstancedMesh?: boolean };
    if (!m.isMesh) return;
    const g = m.geometry, tris = (g.index ? g.index.count : (g.getAttribute("position")?.count ?? 0)) / 3;
    let name = "";
    for (let p: THREE.Object3D | null = o; p && !name; p = p.parent) name = p.name;
    const key = `${name || "unnamed"}:${m.isInstancedMesh ? "instanced" : "mesh"}`;
    out[key] = (out[key] ?? 0) + Math.round(tris * (m.isInstancedMesh ? m.count ?? 1 : 1));
  });
  return Object.fromEntries(Object.entries(out).sort((a, b) => b[1] - a[1]).slice(0, 12));
}

/**
 * Paces and sizes the preview: draws at the device's pace (30 or 60 fps) instead of every screen refresh,
 * sets sharpness from the pixel budget, and gives sharpness back step by step while frames run late.
 */
function Governor({ still, q }: { still: boolean; q: HeroPreviewQuality }) {
  const { invalidate, setDpr, size, gl, scene } = useThree();
  useEffect(() => { heroScene = scene; return () => { heroScene = null; }; }, [scene]);
  const steps = useRef(0);
  const run = useRef({ avg: 1 / q.fps, lateFor: 0, warm: 0, before: 0, done: false });
  const apply = useRef(() => {});
  apply.current = () => {
    const dpr = heroDpr(size.width, size.height, window.devicePixelRatio || 1, q, steps.current);
    heroStats.dpr = dpr; heroStats.steps = steps.current; heroStats.pace = q.fps;
    setDpr(dpr);
  };
  useEffect(() => { apply.current(); invalidate(); }, [size.width, size.height, q, invalidate]);
  useEffect(() => {
    if (still) return;
    let raf = 0, last = 0;
    const gap = 1000 / q.fps - 3; // small tolerance so a 60 Hz screen never skips a frame on jitter
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < gap) return;
      last = now;
      invalidate();
    };
    raf = requestAnimationFrame(tick);
    run.current.warm = 0; run.current.lateFor = 0;
    return () => cancelAnimationFrame(raf);
  }, [still, q, invalidate]);
  useFrame((_, raw) => {
    heroStats.calls = gl.info.render.calls; heroStats.triangles = gl.info.render.triangles;
    if (still) return;
    const r = run.current, d = Math.min(raw, 0.25);
    r.avg += (d - r.avg) * 0.1; // smoothed, so one hitch (shader compile, a build arriving) is not a slow device
    heroStats.fps = 1 / Math.max(r.avg, 0.001);
    r.warm += d;
    if (r.warm < 3) return;
    if (r.before > 0) {
      // A step that bought no speed is taken back and the governor rests: the slowness is not about pixels.
      if (heroStats.fps < r.before * 1.15) { steps.current -= 1; r.done = true; apply.current(); }
      r.before = 0;
    }
    r.lateFor = heroRunsLate(heroStats.fps, q) ? r.lateFor + d : 0;
    if (!r.done && r.lateFor >= 2 && steps.current < HERO_MAX_STEPS) {
      r.before = heroStats.fps;
      steps.current += 1; r.lateFor = 0; r.warm = 0;
      apply.current();
    }
  });
  return null;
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
  const q = useMemo(() => heroPreviewQuality(isLimitedHardware()), []);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __bwHeroStats?: () => typeof heroStats };
    w.__bwHeroStats = () => ({ ...heroStats, parts: heroParts() });
    return () => { delete w.__bwHeroStats; };
  }, []);
  const spots = BUILD_PLOTS.map((p) => [p[0] * PITCH, p[1] * PITCH] as const);
  const guardians = useGuardianPicks();
  // The rest of the country shows the real parcels of one BITMAP per cell: the Guardian standing there, then the next summoned Guardians' BITMAPs.
  const lands = useMemo(() => {
    const used = new Set(towers.map((b) => b.height));
    const free = guardians.filter((g) => !used.has(g.height));
    return LAND_CELLS.slice(0, q.landCells).map((p, i) => ({ plot: p, height: free[i]?.height })).filter((l): l is { plot: readonly [number, number]; height: number } => l.height != null);
  }, [guardians, towers, q]);

  return (
    <SafeCanvas dpr={1} frameloop="demand" orthographic camera={{ position: [45, 38, 45], zoom: 10, near: 0.1, far: 400 }} gl={{ powerPreference: "low-power", antialias: q.antialias, alpha: true }}
      onCreated={({ camera }) => camera.lookAt(0, 2, 0)}>
      <Framing />
      <Governor still={still} q={q} />
      <ambientLight intensity={0.95} />
      <directionalLight position={[-40, 34, 6]} intensity={1.9} color={palette.sun} />
      <pointLight position={[-20, 12, -10]} intensity={60} distance={60} color={palette.signal} />
      <Turntable still={still}>
        <Country ground={palette.ground} rim={palette.signal} cols={q.gridCols} maskWidth={q.maskWidth} />
        <Sentinels />
        {lands.map((l) => <OrangeParcels key={`land-${l.plot[0]}:${l.plot[1]}`} clip height={l.height} position={[l.plot[0] * PITCH, 0, l.plot[1] * PITCH]} />)}
        {day > 0 && <Festive day={day} />}
        <Suspense fallback={null}>
          {towers.map((b, i) => {
            const spot = spots[i];
            return spot ? <group name="build" key={b.height}><OrangeParcels height={b.height} position={[spot[0], landY(spot[0], spot[1]), spot[1]]} /><ForgeBuild3D height={b.height} cell={BUILD_CELL} position={[spot[0], landY(spot[0], spot[1]), spot[1]]} /></group> : null;
          })}
        </Suspense>
      </Turntable>
    </SafeCanvas>
  );
}
