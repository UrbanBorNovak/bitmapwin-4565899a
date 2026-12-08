import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Hull } from "@/lib/shipyard";
import type { Frame } from "./ship-frame";
import { cruiseBoatMount, cruiseRoof } from "./cruise-fit";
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
  const radius = Math.min(t * 0.18, width * 0.065);
  const z = -width * 0.35, x = -length * 0.32, height = t * 1.6;
  const curve = useMemo(() => new THREE.CatmullRomCurve3([
    new THREE.Vector3(x + t * 0.35, height + radius, z),
    new THREE.Vector3(-length * 0.15, t * 1.35, z - width * 0.04),
    new THREE.Vector3(length * 0.02, t * 0.75, z + width * 0.03),
    new THREE.Vector3(length * 0.16, radius + t * 0.08, z),
    new THREE.Vector3(length * 0.23, radius + t * 0.08, z),
  ]), [length, width, t, radius, x, height, z]);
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
    {Array.from({ length: 10 }, (_, i) => box([x - t * 1.45 + (i + 0.5) * t * 0.11, (i + 1) / 10 * (height - t * 0.08), z], [t * 0.12, t * 0.04, t * 0.48], c.deck))}
    {[-1, 1].map(s => <Beam key={s} a={[x - t * 1.45, 0, z + s * t * 0.22]} b={[x - t * 0.35, height - t * 0.08, z + s * t * 0.22]} r={t * 0.025} color={c.metal} bp={bp} />)}
    {[-1, 1].map(s => <group key={`rail-${s}`}>
      <Beam a={[x - t * 1.45, t * 0.5, z + s * t * 0.26]} b={[x - t * 0.35, height + t * 0.5, z + s * t * 0.26]} r={t * 0.018} color={c.metal} bp={bp} />
      {[0, 0.5, 1].map(u => <Beam key={u} a={[x - t * 1.45 + u * t * 1.1, u * (height - t * 0.08), z + s * t * 0.26]} b={[x - t * 1.45 + u * t * 1.1, t * 0.5 + u * height, z + s * t * 0.26]} r={t * 0.018} color={c.metal} bp={bp} />)}
      <Beam a={[x - t * 0.35, height + t * 0.5, z + s * t * 0.26]} b={[x + t * 0.35, height + t * 0.5, z + s * t * 0.26]} r={t * 0.018} color={c.metal} bp={bp} />
      <Beam a={[x + t * 0.35, height, z + s * t * 0.26]} b={[x + t * 0.35, height + t * 0.5, z + s * t * 0.26]} r={t * 0.018} color={c.metal} bp={bp} />
    </group>)}
    {[0.2, 0.45, 0.7, 0.9].map(u => { const p = curve.getPoint(u); return <Beam key={u} a={[p.x, 0, p.z]} b={[p.x, p.y - radius, p.z]} r={t * 0.045} color={c.metal} bp={bp} />; })}
    {box([length * 0.22, t * 0.04, z], [length * 0.12, t * 0.08, radius * 2.5], c.sensor)}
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