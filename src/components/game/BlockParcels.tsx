/**
 * BLOCK PARCELS — the real transactions of a BITMAP, drawn on its own tile in
 * the Oasis. One parcel per transaction, sized by its real vbyte class.
 *
 * Canonical parcel metric: a parcel of class N is always N × PARCEL_UNIT wide,
 * whatever district it sits in — a size-5 parcel on #9 has the same build
 * envelope as a size-5 parcel on #840000. Districts are never rescaled to fit
 * their tile; parcels that fall outside the tile window are culled instead.
 *
 * Streaming: the BITMAP underfoot plus the ones on the side the walker is
 * nearest to are mounted (at most four; only the one underfoot on low
 * graphics), the rest of the ring is prefetched, and packed layouts are kept
 * in a 16-block cache.
 */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as THREE from "three";
import { blockSizeMapQuery } from "@/lib/block-bytes";
import { packParcels } from "@/components/TerritoryCanvas";
import { groundY, subscribeTerrain, terrainVersion } from "@/lib/world-terrain";
import { getValidParcelIndexes } from "@/lib/oasis-parcels.functions";
import { SafeHtml } from "@/components/game/SafeHtml";
import { quadHeights, scheduleNearby } from "@/lib/oasis-load-schedule";
import { useQuality } from "@/graphics/QualityContext";

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

const GRID = 1_000;
const WORLD_SIZE = 850;
const CELL = WORLD_SIZE / GRID;
/** Avatar stride (one BITMAP is 10 strides across). */
const STRIDE = 0.01;
/** Canonical edge of a size-1 parcel, identical in every district. */
export const PARCEL_UNIT = (STRIDE * 10) / 24;
/** Canonical footprint (edge length, world units) of a parcel of a given class. */
export const parcelFootprint = (size: number) => size * PARCEL_UNIT;
/** Canonical footprint in avatar strides — the portable build envelope. */
export const parcelStrides = (size: number) => parcelFootprint(size) / STRIDE;

/** Valid child-parcel inscriptions are solid Bitcoin orange; unclaimed transactions are clear glass. */
const VALID_COLOR = new THREE.Color("#f7931a");
const GLASS_COLOR = new THREE.Color("#cfe8f0");
/**
 * A unit box without its underside: slabs are sunk into the ground, so the
 * bottom is never seen. Shared by every slab instead of one geometry each.
 */
const SLAB_GEOMETRY = (() => {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const index = Array.from(box.index!.array);
  // BoxGeometry faces run +x, -x, +y, -y, +z, -z with six indices each.
  index.splice(18, 6);
  box.setIndex(index);
  box.clearGroups();
  return box;
})();
/**
 * Unclaimed parcels are thousands of see-through slabs covering the ground
 * under the visitor: a plain lit material, because a clear-coated physical one
 * was the most expensive thing on screen.
 */
const GLASS_MATERIAL = new THREE.MeshLambertMaterial({ color: GLASS_COLOR, transparent: true, opacity: 0.22, depthWrite: false });
const SOLID_MATERIAL = new THREE.MeshLambertMaterial({ color: VALID_COLOR });
const noRaycast = () => {};
const dummy = new THREE.Object3D();
const MAX_CACHE = 16;

const packCache = new Map<string, ReturnType<typeof packParcels>>();
/** Low, capped slab height: big parcels used to grow into walls that cut across the view. */
function parcelLift(size: number) {
  return Math.min(PARCEL_UNIT * Math.sqrt(size) * 0.9, STRIDE * 0.35);
}

function cachedPack(height: number, classes: number[]) {
  const key = `${height}:${classes.length}`;
  let hit = packCache.get(key);
  if (hit) {
    packCache.delete(key);
    packCache.set(key, hit);
    return hit;
  }
  hit = packParcels(classes);
  packCache.set(key, hit);
  if (packCache.size > MAX_CACHE) packCache.delete(packCache.keys().next().value as string);
  return hit;
}

const ParcelSlab = memo(function ParcelSlab({ height }: { height: number }) {
  const { data } = useQuery(blockSizeMapQuery(height));
  const { data: validParcels } = useQuery({
    queryKey: ["valid-parcel-indexes", height],
    queryFn: () => getValidParcelIndexes({ data: { height } }),
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const validSet = useMemo(() => new Set(validParcels?.indexes ?? []), [validParcels]);
  const solid = useRef<THREE.InstancedMesh>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const owners = useMemo(() => new Map((validParcels?.parcels ?? []).map((p) => [p.index, p])), [validParcels]);
  const glass = useRef<THREE.InstancedMesh>(null);
  const group = useRef<THREE.Group>(null);
  const grow = useRef(0);
  const terrain = useSyncExternalStore(subscribeTerrain, terrainVersion, terrainVersion);
  const packed = useMemo(
    () => (data?.classes?.length ? cachedPack(height, data.classes) : null),
    [data, height],
  );
  const cx = (height % GRID + 0.5) * CELL - WORLD_SIZE / 2;
  const cz = (Math.floor(height / GRID) + 0.5) * CELL;

  const inside = useMemo(() => {
    if (!packed) return [];
    const half = (packed.grid * PARCEL_UNIT) / 2;
    const lim = CELL * 0.49;
    return packed.parcels.filter((p) => {
      const x = p.x * PARCEL_UNIT - half;
      const z = p.y * PARCEL_UNIT - half;
      const s = p.size * PARCEL_UNIT;
      return x >= -lim && z >= -lim && x + s <= lim && z + s <= lim;
    });
  }, [packed]);
  const solidCount = inside.filter((p) => validSet.has(p.index)).length;
  const glassCount = inside.length - solidCount;
  const solidList = useMemo(() => inside.filter((p) => validSet.has(p.index)), [inside, validSet]);

  useLayoutEffect(() => {
    if (!packed) return;
    const half = (packed.grid * PARCEL_UNIT) / 2;
    let si = 0;
    let gi = 0;
    for (const p of inside) {
      const s = p.size * PARCEL_UNIT;
      const lx = p.x * PARCEL_UNIT - half + s / 2;
      const lz = p.y * PARCEL_UNIT - half + s / 2;
      const ground = groundY(cx + lx, cz + lz);
      const lift = parcelLift(p.size);
      const sink = STRIDE * 0.6;
      const h = lift + sink;
      dummy.position.set(lx, ground + lift - h / 2, lz);
      dummy.scale.set(s * 0.88, h, s * 0.88);
      dummy.updateMatrix();
      const target = validSet.has(p.index) ? solid.current : glass.current;
      if (!target) continue;
      target.setMatrixAt(target === solid.current ? si++ : gi++, dummy.matrix);
    }
    for (const t of [solid.current, glass.current]) {
      if (!t) continue;
      t.instanceMatrix.needsUpdate = true;
      t.computeBoundingSphere();
    }
    grow.current = 0;
  }, [packed, inside, cx, cz, validSet, terrain, solidCount, glassCount]);

  // The slab shape and materials are shared, so only each slab's own instance
  // buffers are released when it leaves.
  const shown = Boolean(packed) && inside.length > 0;
  useEffect(() => {
    const s = solid.current;
    const g = glass.current;
    return () => {
      s?.dispose();
      g?.dispose();
    };
  }, [shown, solidCount, glassCount]);

  // Rise out of the ground instead of popping in.
  useFrame((_, raw) => {
    const g = group.current;
    if (!g || grow.current >= 1) return;
    grow.current = Math.min(1, grow.current + Math.min(raw, 0.05) * 2.5);
    const e = 1 - Math.pow(1 - grow.current, 3);
    g.scale.y = Math.max(0.001, e);
  });

  if (!packed || inside.length === 0) return null;
  return (
    <group ref={group} position={[cx, 0, cz]} scale={[1, 0.001, 1]}>
      {solidCount > 0 ? (
        <instancedMesh
          key={`s${solidCount}`}
          ref={solid}
          args={[SLAB_GEOMETRY, SOLID_MATERIAL, solidCount]}
          dispose={null}
          onClick={(e) => {
            e.stopPropagation();
            const p = e.instanceId !== undefined ? solidList[e.instanceId] : undefined;
            setPicked(p ? p.index : null);
          }}
          onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
          onPointerOut={() => { document.body.style.cursor = ""; }}
        />
      ) : null}
      {glassCount > 0 ? (
        <instancedMesh key={`g${glassCount}`} ref={glass} args={[SLAB_GEOMETRY, GLASS_MATERIAL, glassCount]} dispose={null} raycast={noRaycast} renderOrder={4} />
      ) : null}
      {picked !== null && packed ? (() => {
        const p = inside.find((q) => q.index === picked);
        const info = owners.get(picked);
        if (!p || !info) return null;
        const half = (packed.grid * PARCEL_UNIT) / 2;
        const s = p.size * PARCEL_UNIT;
        const lx = p.x * PARCEL_UNIT - half + s / 2;
        const lz = p.y * PARCEL_UNIT - half + s / 2;
        const top = groundY(cx + lx, cz + lz) + parcelLift(p.size) + STRIDE;
        return (
          <SafeHtml center position={[lx, top, lz]} zIndexRange={[20, 0]}>
            <div className="w-56 border border-border bg-background/95 p-3 font-mono text-[11px] text-foreground shadow-lg">
              <div className="mb-1 flex items-center justify-between">
                <span className="font-bold text-bitcoin" data-no-translate>{info.index}.{height}.BITMAP</span>
                <button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => setPicked(null)} aria-label="Close">×</button>
              </div>
              <div className="text-muted-foreground">PARCEL #{info.index}</div>
              <div className="mt-1">
                HOLDER{" "}
                {info.owner ? (
                  <a className="text-signal underline" href={`/profile/${info.owner}`} data-no-translate>{short(info.owner)}</a>
                ) : (
                  <span className="text-muted-foreground">UNKNOWN</span>
                )}
              </div>
              <a className="mt-1 block truncate text-signal underline" href={`https://ordinals.com/inscription/${info.inscriptionId}`} target="_blank" rel="noreferrer" data-no-translate>
                #{info.inscriptionNumber} · {info.inscriptionId.slice(0, 10)}…
              </a>
            </div>
          </SafeHtml>
        );
      })() : null}
    </group>
  );
});

/** Past this share of a BITMAP the walker counts as standing on its other half. */
const SIDE_SWITCH = 0.08;

/** Mounts the BITMAP underfoot, the near-side neighbours and the selection; prefetches the ring around them. */
export function BlockParcels({
  pose,
  selectedHeight,
}: {
  pose: React.RefObject<{ x: number; y: number; z: number }>;
  selectedHeight: number | null;
}) {
  const [here, setHere] = useState<number | null>(null);
  const [side, setSide] = useState<[number, number]>([1, 1]);
  const sideRef = useRef<[number, number]>([1, 1]);
  const lean = useQuality().quality.resolved === "low";
  const last = useRef(-1);
  const qc = useQueryClient();
  const [admitted, setAdmitted] = useState<number[]>([]);

  useFrame(() => {
    const p = pose.current;
    if (!p) return;
    if (p.y - groundY(p.x, p.z) > CELL * 6) {
      if (last.current !== -2) { last.current = -2; setHere(null); }
      return;
    }
    const col = Math.floor((p.x + WORLD_SIZE / 2) / CELL);
    const row = Math.floor(p.z / CELL);
    const h = col < 0 || row < 0 || col >= GRID || row >= GRID ? -3 : row * GRID + col;
    const fresh = h !== last.current;
    if (fresh) {
      last.current = h;
      setHere(h >= 0 ? h : null);
    }
    // Which half of the BITMAP the walker stands on, with a dead band so the
    // neighbours do not flip back and forth around the middle.
    const fx = (p.x + WORLD_SIZE / 2) / CELL - col;
    const fz = p.z / CELL - row;
    const [sx, sz] = sideRef.current;
    const pick = (f: number, old: number) => (fresh ? (f < 0.5 ? -1 : 1) : f < 0.5 - SIDE_SWITCH ? -1 : f > 0.5 + SIDE_SWITCH ? 1 : old);
    const nx = pick(fx, sx), nz = pick(fz, sz);
    if (nx !== sx || nz !== sz) {
      sideRef.current = [nx, nz];
      setSide([nx, nz]);
    }
  });

  const wanted = useMemo(
    () => (here === null ? [] : lean ? [here] : quadHeights(here, side[0], side[1])),
    [here, lean, side],
  );
  // Keep overlapping details while moving, but never draw work from an abandoned horizon.
  const visible = admitted.filter(h => wanted.includes(h));

  useEffect(() => {
    if (here === null) { setAdmitted([]); return; }
    setAdmitted(previous => previous.filter(h => wanted.includes(h)));
    return scheduleNearby(here,
      h => setAdmitted(previous => previous.includes(h) ? previous : [...previous, h]),
      h => qc.prefetchQuery(blockSizeMapQuery(h)),
      wanted,
      1,
    );
  }, [here, qc, wanted]);

  return (
    <>
      {visible.map((h) => <ParcelSlab key={h} height={h} />)}
      {selectedHeight !== null && !visible.includes(selectedHeight) ? (
        <ParcelSlab key={`sel-${selectedHeight}`} height={selectedHeight} />
      ) : null}
    </>
  );
}
