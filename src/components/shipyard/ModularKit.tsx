import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { FLEET_SECTIONS, equipmentMount, type EquipmentId, type SectionId } from "@/lib/shipyard-modules";
import type { UsvConfig } from "@/lib/shipyard-usv-config";
import { pt, sheer, type Frame } from "./ship-frame";
import { usvPalette } from "./UsvKit";

export function sectionJointGeometry(f: Frame, section: typeof FLEET_SECTIONS[number]) {
  return [section.from, section.to].filter((u) => u > 0 && u < 1).map((u) => {
    const points = [1, -1].flatMap((side) => Array.from({ length: 41 }, (_, j) => { const p = pt(f, u, (side === 1 ? j : 40 - j) / 40, side); return new THREE.Vector2(p[2], p[1]); }));
    const outline = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3((u - 0.5) * f.L, p.y, p.x)));
    return { u, shape: new THREE.Shape(points), outline };
  });
}

export function SectionJoint({ f, section, bp }: { f: Frame; section: typeof FLEET_SECTIONS[number]; bp: boolean }) {
  const c = useMemo(usvPalette, []);
  const joints = useMemo(() => sectionJointGeometry(f, section), [f, section]);
  useEffect(() => () => joints.forEach((j) => j.outline.dispose()), [joints]);
  return <>{joints.map(({ u, shape, outline }) => <group key={u}>
    {!bp && <mesh position={[(u - 0.5) * f.L, 0, 0]} rotation={[0, -Math.PI / 2, 0]}><shapeGeometry args={[shape]} /><meshStandardMaterial color={c.deck} side={THREE.DoubleSide} /></mesh>}
    <lineLoop geometry={outline}><lineBasicMaterial color={c.joint} /></lineLoop>
  </group>)}</>;
}

/** Scaled equipment envelopes, not manufacturer models or fabrication geometry. */
export function BayEquipment({ f, section, slot, id, bp, placement = "bay" }: { f: Frame; section: SectionId; slot: number; id: EquipmentId; bp: boolean; placement?: "bay" | "systems" }) {
  const c = useMemo(usvPalette, []);
  if (id === "none") return null;
  const mount = equipmentMount(section, slot, placement);
  const u = mount.station;
  const w = f.B * f.hb(u, 1) * 0.3;
  const l = f.L * mount.lengthFraction;
  const h = Math.max(0.15, Math.min(f.D * 0.3, w * 0.6));
  const mat = (color: THREE.Color) => bp ? <meshBasicMaterial color={c.sensor} wireframe /> : <meshStandardMaterial color={color} roughness={0.55} metalness={0.3} />;
  const box = (p: [number, number, number], size: [number, number, number], color = c.shell) => <mesh position={p} castShadow><boxGeometry args={size} />{mat(color)}</mesh>;
  return <group name={`${placement === "systems" ? "systems" : "bay"}-${section}-${slot}-${id}`} position={[(u - 0.5) * f.L, f.D + sheer(u, f.D) + 0.03, mount.lateral * w]}>
    {box([0, h * 0.08, 0], [l, h * 0.16, w], c.metal)}
    {(id === "radar" || id === "sensors") && <>
      <mesh position={[0, h * 1.7, 0]}><cylinderGeometry args={[h * 0.06, h * 0.1, h * 3.2, 12]} />{mat(c.metal)}</mesh>
      <mesh position={[0, h * 3.5, 0]}><sphereGeometry args={[h * 0.35, 16, 12]} />{mat(c.shell)}</mesh>
      {id === "radar" ? box([0, h * 2.5, 0], [h * 0.18, h * 0.15, w * 1.3], c.sensor) : <>{box([h * 0.2, h * 2, 0], [h * 0.4, h * 0.3, h * 0.4], c.sensor)}<mesh position={[0, h * 2.8, 0]}><cylinderGeometry args={[h * 0.3, h * 0.3, h * 0.2, 16]} />{mat(c.solar)}</mesh></>}
    </>}
    {id === "crane" && <><mesh position={[0, h, 0]}><cylinderGeometry args={[h * 0.16, h * 0.2, h * 2, 12]} />{mat(c.joint)}</mesh>{box([l * 0.25, h * 2, 0], [l * 0.9, h * 0.2, h * 0.2], c.joint)}{box([l * 0.65, h * 1.45, 0], [h * 0.025, h, h * 0.025], c.metal)}</>}
    {(id === "cargo" || id === "lab" || id === "battery") && <>{box([0, h * 0.65, 0], [l * 0.9, h, w * 0.85], id === "cargo" ? c.joint : c.shell)}{[-0.3, 0, 0.3].map((k) => <group key={k}>{box([l * k, h * 0.65, w * 0.435], [l * 0.025, h * 0.85, h * 0.025], c.metal)}</group>)}{id === "lab" && box([0, h * 0.8, -w * 0.435], [l * 0.55, h * 0.3, h * 0.03], c.sensor)}</>}
    {id === "solar" && <>{box([0, h * 0.25, 0], [l * 0.95, h * 0.08, w * 0.92], c.solar)}{[-0.3, -0.1, 0.1, 0.3].map((k) => <group key={k}>{box([l * k, h * 0.3, 0], [l * 0.012, h * 0.02, w * 0.92], c.metal)}</group>)}</>}
    {id === "winch" && <><mesh position={[0, h * 0.55, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[h * 0.45, h * 0.45, w * 0.65, 18]} />{mat(c.solar)}</mesh>{[-1, 1].map((side) => <mesh key={side} position={[0, h * 0.55, side * w * 0.35]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[h * 0.6, h * 0.6, h * 0.06, 18]} />{mat(c.metal)}</mesh>)}</>}
    {id === "tender" && <mesh position={[0, h * 0.45, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.7]}><capsuleGeometry args={[Math.min(w * 0.3, l * 0.2), l * 0.55, 4, 12]} />{mat(c.shell)}</mesh>}
    {id === "seating" && <>{box([0, h * 0.45, 0], [l * 0.85, h * 0.15, w * 0.85], c.shell)}{box([-l * 0.35, h * 0.8, 0], [h * 0.12, h * 0.7, w * 0.85], c.shell)}</>}
  </group>;
}

export function FleetPropulsion({ f, config, bp }: { f: Frame; config: UsvConfig; bp: boolean }) {
  const c = useMemo(usvPalette, []);
  const r = Math.max(0.06, Math.min(f.T * 0.24, f.B * 0.065));
  const mat = (color: THREE.Color) => bp ? <meshBasicMaterial color={c.sensor} wireframe /> : <meshStandardMaterial color={color} metalness={0.7} roughness={0.3} side={THREE.DoubleSide} />;
  return <group name={`propulsion-${config.propulsion}`}>{[-1, 1].map((side) => <group key={side} position={[-f.L * 0.48, f.T * 0.42, side * f.B * 0.2]}>
    <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 0.4, r * 0.6, r * 3, 16]} />{mat(c.metal)}</mesh>
    {config.propulsion === "waterjets" ? <><mesh position={[-r * 1.5, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r, r * 0.8, r * 1.8, 24, 1, true]} />{mat(c.metal)}</mesh><mesh position={[r * 2, -f.T * 0.35, 0]}><boxGeometry args={[r * 4, r * 0.2, r * 1.5]} />{mat(c.solar)}</mesh></> : <>
      {config.propulsion !== "shaft" && <mesh position={[r, f.T * 0.28, 0]}><boxGeometry args={[r * 0.5, f.T * 0.56, r * 0.4]} />{mat(c.metal)}</mesh>}
      <group position={[-r * 1.7, 0, 0]}>{[0, 1, 2, 3].map((k) => <mesh key={k} rotation={[k * Math.PI / 2 + 0.3, 0, 0]}><boxGeometry args={[r * 0.15, r * 1.8, r * 0.35]} />{mat(c.joint)}</mesh>)}</group>
      {config.propulsion === "nozzles" && <mesh position={[-r * 1.7, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[r * 1.2, r * 1.2, r * 1.2, 24, 1, true]} />{mat(c.shell)}</mesh>}
      {config.propulsion === "shaft" && <mesh position={[-r * 3, r * 0.2, 0]}><boxGeometry args={[r * 1.3, r * 2.4, r * 0.15]} />{mat(c.metal)}</mesh>}
    </>}
  </group>)}</group>;
}