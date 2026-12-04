import { useMemo } from "react";
import * as THREE from "three";
import type { UsvSection } from "@/lib/shipyard-usv";
import type { UsvConfig } from "@/lib/shipyard-usv-config";
import { pt, sheer, type Frame } from "./ship-frame";

export function usvPalette() {
  const css = typeof document === "undefined" ? null : getComputedStyle(document.documentElement);
  const color = (name: string) => new THREE.Color(css?.getPropertyValue(`--shipyard-usv-${name}`).trim() || undefined);
  return { shell: color("shell"), deck: color("deck"), metal: color("metal"), solar: color("solar"), joint: color("joint"), sensor: color("sensor"), port: color("port"), starboard: color("starboard") };
}

/** Concept interfaces and equipment only: no tolerances, fastener sizing or autonomous control. */
export function UsvKit({ f, section, bp, config, jointsVisible = true, propulsionVisible = true }: { f: Frame; section: UsvSection; bp: boolean; config: UsvConfig; jointsVisible?: boolean; propulsionVisible?: boolean }) {
  const c = useMemo(usvPalette, []);
  const x = (u: number) => (u - 0.5) * f.L;
  const y = (u: number) => f.D + sheer(u, f.D);
  const mat = (color: THREE.Color) => bp ? <meshBasicMaterial color={c.sensor} wireframe /> : <meshStandardMaterial color={color} roughness={0.5} metalness={0.3} side={THREE.DoubleSide} />;
  const box = (p: [number, number, number], size: [number, number, number], color: THREE.Color) => <mesh position={p} castShadow><boxGeometry args={size} />{mat(color)}</mesh>;
  const joints = useMemo(() => [section.from, section.to].filter((u) => u > 0 && u < 1).map((u) => {
    const points = [1, -1].flatMap((side) => Array.from({ length: 41 }, (_, j) => {
      const p = pt(f, u, (side === 1 ? j : 40 - j) / 40, side);
      return new THREE.Vector2(p[2], p[1]);
    }));
    return { u, shape: new THREE.Shape(points), outline: points.map((p) => new THREE.Vector3(x(u), p.y, p.x)) };
  }), [f, section]);
  return <>
    {jointsVisible && joints.map(({ u, shape, outline }) => <group key={u}>
      <mesh position={[x(u), 0, 0]} rotation={[0, -Math.PI / 2, 0]}><shapeGeometry args={[shape]} />{mat(c.deck)}</mesh>
      <lineLoop><bufferGeometry attach="geometry" onUpdate={(g) => g.setFromPoints(outline)} /><lineBasicMaterial color={c.joint} /></lineLoop>
      {[-1, 1].flatMap((side) => [0.3, 0.65, 0.9].map((z) => {
        const p = pt(f, u, z, side);
        return <mesh key={`${side}-${z}`} position={[x(u), p[1], p[2] * 0.82]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[f.s * 0.025, f.s * 0.025, f.s * 0.03, 6]} />{mat(c.metal)}</mesh>;
      }))}
    </group>)}
    {section.id === "bow" && <>
      {box([x(0.8), y(0.8) + f.s * 0.08, 0], [f.s * 0.32, f.s * 0.16, f.s * 0.4], c.shell)}
      <mesh position={[x(0.8), y(0.8) + f.s * 0.48, 0]}><cylinderGeometry args={[f.s * 0.025, f.s * 0.045, f.s * 0.8, 12]} />{mat(c.metal)}</mesh>
      <mesh position={[x(0.8), y(0.8) + f.s * 0.93, 0]}><sphereGeometry args={[f.s * 0.12, 20, 12]} />{mat(c.shell)}</mesh>
      {config.autonomy !== "waypoint" && <>
        <mesh position={[x(0.8), y(0.8) + f.s * 0.66, 0]}><cylinderGeometry args={[f.s * 0.11, f.s * 0.11, f.s * 0.13, 20]} />{mat(c.sensor)}</mesh>
        {[-1, 1].map((side) => <group key={side} position={[x(0.8) + f.s * 0.12, y(0.8) + f.s * 0.4, side * f.s * 0.13]}>
          {box([0, 0, 0], [f.s * 0.18, f.s * 0.12, f.s * 0.16], c.solar)}
          <mesh position={[f.s * 0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[f.s * 0.04, f.s * 0.04, f.s * 0.05, 12]} />{mat(c.sensor)}</mesh>
        </group>)}
      </>}
      {[1, -1].map((side) => <mesh key={side} position={[x(0.84), y(0.84) + f.s * 0.05, side * f.B * f.hb(0.84, 1) * 0.38]}><sphereGeometry args={[f.s * 0.035, 10, 8]} />{mat(side === 1 ? c.port : c.starboard)}</mesh>)}
    </>}
    {section.id === "mission" && <>
      {box([0, y(0.5) + f.s * 0.07, 0], [f.L * 0.32, f.s * 0.14, f.B * 0.62], c.shell)}
      {box([0, y(0.5) + f.s * 0.15, 0], [f.L * 0.3, f.s * 0.025, f.B * 0.57], config.propulsion === "solar" ? c.solar : c.deck)}
      {config.propulsion === "solar" && Array.from({ length: 8 }, (_, i) => <group key={i}>{box([(i - 3.5) * f.L * 0.037, y(0.5) + f.s * 0.166, 0], [f.s * 0.008, f.s * 0.008, f.B * 0.57], c.metal)}</group>)}
      {config.autonomy !== "waypoint" && box([x(0.58), y(0.58) + f.s * 0.25, 0], [f.s * 0.3, f.s * 0.18, f.s * 0.35], c.sensor)}
      {config.autonomy === "cooperative" && <mesh position={[x(0.4), y(0.4) + f.s * 0.45, 0]}><cylinderGeometry args={[f.s * 0.015, f.s * 0.025, f.s * 0.65, 8]} />{mat(c.metal)}</mesh>}
      {[-1, 1].map((s) => <group key={s}>
        {box([0, y(0.5) + f.s * 0.065, s * f.B * 0.37], [f.L * 0.35, f.s * 0.04, f.s * 0.06], c.metal)}
        {[0.36, 0.64].map((u) => <mesh key={u} position={[x(u), y(0.5) + f.s * 0.12, s * f.B * 0.29]}><cylinderGeometry args={[f.s * 0.025, f.s * 0.025, f.s * 0.03, 6]} />{mat(c.joint)}</mesh>)}
      </group>)}
    </>}
    {section.id === "stern" && <>
      {box([x(0.14), y(0.14) + f.s * 0.04, 0], [f.L * 0.16, f.s * 0.08, f.B * 0.55], c.deck)}
      {box([x(0.18), y(0.18) + f.s * 0.1, f.B * 0.22], [f.s * 0.08, f.s * 0.09, f.s * 0.08], c.joint)}
      {propulsionVisible && (config.propulsion === "waterjets" ? [-1, 1].map((side) => <group key={side} position={[x(0), f.T * 0.7, side * f.B * 0.19]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[f.s * 0.16, f.s * 0.12, f.s * 0.5, 24, 1, true]} />{mat(c.metal)}</mesh>
        <mesh position={[-f.s * 0.26, 0, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[f.s * 0.14, f.s * 0.025, 8, 24]} />{mat(c.joint)}</mesh>
        {box([f.s * 0.25, -f.T * 0.4, 0], [f.s * 0.6, f.s * 0.05, f.s * 0.25], c.solar)}
      </group>) : [-1, 1].map((side) => <group key={side} position={[x(0.08), f.T * 0.55, side * f.B * 0.22]}>
        {box([0, f.T * 0.25, 0], [f.s * 0.08, f.T * 0.5, f.s * 0.05], c.metal)}
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[f.s * 0.1, f.s * 0.13, f.s * 0.45, 20]} />{mat(c.deck)}</mesh>
        <group position={[-f.s * 0.25, 0, 0]}>
          <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[f.s * 0.18, f.s * 0.025, 8, 24]} />{mat(c.metal)}</mesh>
          {config.propulsion === "nozzles" && <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[f.s * 0.21, f.s * 0.21, f.s * 0.27, 24, 1, true]} />{mat(c.shell)}</mesh>}
          {[0, 1, 2].map((i) => <mesh key={i} rotation={[i * Math.PI * 2 / 3, 0, 0]} position={[0, 0, 0]}><boxGeometry args={[f.s * 0.02, f.s * 0.3, f.s * 0.04]} />{mat(c.metal)}</mesh>)}
        </group>
      </group>))}
    </>}
  </>;
}