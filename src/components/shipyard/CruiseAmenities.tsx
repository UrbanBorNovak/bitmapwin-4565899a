import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Hull } from "@/lib/shipyard";
import type { Frame } from "./ship-frame";
import { cruiseBoatMount, cruisePool, cruiseRoof, cruiseSlideLayout } from "./cruise-fit";
import { usvPalette } from "./UsvKit";

type Point = [number, number, number];
function Beam({ a, b, r, color, bp }: { a: Point; b: Point; r: number; color: THREE.Color; bp: boolean }) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const direction = end.clone().sub(start);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  return <mesh position={start.add(end).multiplyScalar(0.5)} quaternion={quaternion}><cylinderGeometry args={[r, r, direction.length(), 8]} />{bp ? <meshBasicMaterial color={color} wireframe /> : <meshStandardMaterial color={color} roughness={0.6} />}</mesh>;
}

/** Open U-shaped flume with a descending centreline, continuous tower and roof supports. */
function CruiseSlide({ f, h, bp }: { f: Frame; h: Hull; bp: boolean }) {
  const c = useMemo(usvPalette, []);
  const roof = cruiseRoof(f, h), { t, length, width } = roof;
  const { radius, x, z, height } = cruiseSlideLayout(roof);
  const curve = useMemo(() => new THREE.CatmullRomCurve3(cruiseSlideLayout({ ...roof, length, width, t }).points.map(p => new THREE.Vector3(...p))), [length, width, t]);
  const geometry = useMemo(() => {
    const positions: number[] = [], indices: number[] = [];
    for (let i = 0; i <= 64; i++) {
      const u = i / 64, p = curve.getPoint(u), tangent = curve.getTangent(u);
      const across = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      for (let j = 0; j <= 12; j++) {
        const angle = j / 12 * Math.PI;
        const offset = across.clone().multiplyScalar(Math.cos(angle) * radius);
        positions.push(p.x + offset.x, p.y - Math.sin(angle) * radius, p.z + offset.z);
        if (i < 64 && j < 12) { const a = i * 13 + j; indices.push(a, a + 13, a + 1, a + 1, a + 13, a + 14); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3)); g.setIndex(indices); g.computeVertexNormals();
    return g;
  }, [curve, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const box = (p: Point, size: Point, color: THREE.Color) => <mesh position={p}><boxGeometry args={size} />{bp ? <meshBasicMaterial color={c.sensor} wireframe /> : <meshStandardMaterial color={color} roughness={0.65} />}</mesh>;
  return <group name="cruise-slide" position={[roof.x, roof.y, 0]}>
    <mesh geometry={geometry}>{bp ? <meshBasicMaterial color={c.sensor} wireframe /> : <meshStandardMaterial color={c.joint} roughness={0.55} side={THREE.DoubleSide} />}</mesh>
    {box([x, height - t * 0.04, z], [t * 0.7, t * 0.08, t * 0.65], c.deck)}
    {[-1, 1].flatMap(a => [-1, 1].map(b => <group key={`${a}-${b}`}>
      {box([x + a * t * 0.29, height / 2 - t * 0.04, z + b * t * 0.26], [t * 0.055, height - t * 0.08, t * 0.055], c.metal)}
      {box([x + a * t * 0.29, t * 0.025, z + b * t * 0.26], [t * 0.13, t * 0.05, t * 0.13], c.deck)}
    </group>))}
    {/* Stair treads and continuous stringers climb aft to the launch platform. */}
    {Array.from({ length: 10 }, (_, i) => <group key={`stair-${i}`}>{box([x - t * 1.45 + (i + 0.5) * t * 0.11, (i + 1) / 10 * (height - t * 0.08), z], [t * 0.12, t * 0.04, t * 0.48], c.deck)}</group>)}
    {[-1, 1].map(s => <Beam key={s} a={[x - t * 1.45, 0, z + s * t * 0.22]} b={[x - t * 0.35, height - t * 0.08, z + s * t * 0.22]} r={t * 0.025} color={c.metal} bp={bp} />)}
    {[-1, 1].map(s => <group key={`rail-${s}`}>
      <Beam a={[x - t * 1.45, t * 0.5, z + s * t * 0.26]} b={[x - t * 0.35, height + t * 0.5, z + s * t * 0.26]} r={t * 0.018} color={c.metal} bp={bp} />
      {[0, 0.5, 1].map(u => <Beam key={u} a={[x - t * 1.45 + u * t * 1.1, u * (height - t * 0.08), z + s * t * 0.26]} b={[x - t * 1.45 + u * t * 1.1, t * 0.5 + u * height, z + s * t * 0.26]} r={t * 0.018} color={c.metal} bp={bp} />)}
      <Beam a={[x - t * 0.35, height + t * 0.5, z + s * t * 0.26]} b={[x + t * 0.35, height + t * 0.5, z + s * t * 0.26]} r={t * 0.018} color={c.metal} bp={bp} />
      <Beam a={[x + t * 0.35, height, z + s * t * 0.26]} b={[x + t * 0.35, height + t * 0.5, z + s * t * 0.26]} r={t * 0.018} color={c.metal} bp={bp} />
    </group>)}
    {[0.2, 0.4, 0.58].map(u => { const p = curve.getPoint(u); return <Beam key={u} a={[p.x, 0, p.z]} b={[p.x, p.y - radius, p.z]} r={t * 0.045} color={c.metal} bp={bp} />; })}
    <CruisePool roof={roof} bp={bp} />
  </group>;
}

function CruisePool({ roof, bp }: { roof: ReturnType<typeof cruiseRoof>; bp: boolean }) {
  const c = useMemo(usvPalette, []), p = cruisePool(roof), { t } = roof;
  const box = (position: Point, size: Point) => <mesh position={position}><boxGeometry args={size} />{bp ? <meshBasicMaterial color={c.sensor} wireframe /> : <meshStandardMaterial color={c.shell} roughness={0.4} />}</mesh>;
  return <group name="cruise-splashdown-pool" position={[p.x, 0, p.z]}>
    {box([0, p.floor, 0], [p.length, p.bottom, p.width])}
    {[-1, 1].map(s => <group key={s}>
      {box([s * (p.length - p.wall) / 2, (p.rim + p.bottom) / 2, 0], [p.wall, p.rim - p.bottom, p.width])}
      {box([0, (p.rim + p.bottom) / 2, s * (p.width - p.wall) / 2], [p.length - p.wall * 2, p.rim - p.bottom, p.wall])}
      {box([s * (p.length - p.wall) / 2, p.rim, 0], [p.wall * 1.5, t * 0.05, p.width + p.wall * 0.5])}
      {box([0, p.rim, s * (p.width - p.wall) / 2], [p.length - p.wall * 2, t * 0.05, p.wall * 1.5])}
    </group>)}
    <mesh name="pool-water" position={[0, p.water, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[p.length - p.wall * 2, p.width - p.wall * 2]} />{bp ? <meshBasicMaterial color={c.sensor} wireframe /> : <meshStandardMaterial color={c.sensor} emissive={c.sensor} emissiveIntensity={0.12} roughness={0.16} metalness={0.15} transparent opacity={0.85} side={THREE.DoubleSide} />}</mesh>
    {/* Ladder is on the opposite end from the flume's splashdown. */}
    {[-1, 1].map(s => <Beam key={s} a={[p.length * 0.3, p.bottom, s * t * 0.16]} b={[p.length * 0.3, p.rim + t * 0.28, s * t * 0.16]} r={t * 0.018} color={c.metal} bp={bp} />)}
    {[0.18, 0.35, 0.52].map(y => <Beam key={y} a={[p.length * 0.3, t * y, -t * 0.16]} b={[p.length * 0.3, t * y, t * 0.16]} r={t * 0.018} color={c.metal} bp={bp} />)}
  </group>;
}

export function CruiseAmenities({ f, h, bp }: { f: Frame; h: Hull; bp: boolean }) {
  const c = useMemo(usvPalette, []);
  if (h.decks < 1) return null;
  return <>
    <CruiseSlide f={f} h={h} bp={bp} />
    {[1, -1].flatMap(side => Array.from({ length: 8 }, (_, i) => {
      const u = h.bridgeAt - 0.24 + i * 0.065, p = cruiseBoatMount(f, h, u, side);
      return <group key={`${side}-${i}`} name={`cruise-lifeboat-${side}-${i}`}>
        <mesh position={[p.x, p.centreY, p.z]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.55]}><capsuleGeometry args={[p.radius, p.t * 0.9, 4, 12]} />{bp ? <meshBasicMaterial color={c.sensor} wireframe /> : <meshStandardMaterial color={c.joint} roughness={0.6} />}</mesh>
        {[-1, 1].map(k => { const x = p.x + k * p.t * 0.32; return <group key={k}>
          <Beam a={[x, p.y, p.inboard]} b={[x, p.boomY, p.inboard]} r={p.t * 0.035} color={c.metal} bp={bp} />
          <Beam a={[x, p.boomY, p.inboard]} b={[x, p.boomY, p.z]} r={p.t * 0.035} color={c.metal} bp={bp} />
          <Beam a={[x, p.boomY, p.z]} b={[x, p.centreY + p.radius, p.z]} r={p.t * 0.008} color={c.deck} bp={bp} />
          <Beam a={[x, p.cradleY - p.t * 0.025, p.inboard]} b={[x, p.cradleY - p.t * 0.025, p.z + side * p.radius * 0.55]} r={p.t * 0.025} color={c.deck} bp={bp} />
        </group>; })}
      </group>;
    }))}
  </>;
}