/**
 * Your saved Shipyard vessel, moored off Koper whenever you are not sailing it.
 * Device-local and look-only: the same procedural hull as the drydock, mounted
 * only while the visitor is near the berth so it costs nothing elsewhere.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Vessel, U } from "@/components/shipyard/ShipyardDrydock";
import type { Hull } from "@/lib/shipyard";
import type { PlayerState } from "@/lib/player-state";
import { loadTestVessel, shipyardRide } from "@/lib/shipyard-sail";
import { MOORING_SIGHT, mooringSpot } from "@/lib/shipyard-mooring";
import { waterSurfaceY } from "@/lib/world-terrain";
import { bakeGroup } from "@/lib/bake-group";

export function MooredVessel({ unit, pose }: { unit: number; pose: React.RefObject<PlayerState | null> }) {
  const [hull, setHull] = useState<Hull | null>(null);
  useEffect(() => { setHull(loadTestVessel()); }, []);
  const fit = useMemo(() => (hull ? shipyardRide(hull).fit : 0), [hull]);
  const berth = useMemo(() => (hull ? mooringSpot(fit * unit * 0.75) : null), [hull, fit, unit]);
  const [near, setNear] = useState(false);
  const group = useRef<THREE.Group>(null);
  const source = useRef<THREE.Group>(null);
  const [baked, setBaked] = useState<THREE.BufferGeometry | null>(null);
  const frames = useRef(0);
  const tick = useRef(0);
  // Leaving the berth frees the model; it is baked again on return.
  useEffect(() => { if (!near) { frames.current = 0; setBaked(null); } }, [near, hull]);
  useEffect(() => () => baked?.dispose(), [baked]);
  useFrame(({ clock }, delta) => {
    if (!berth) return;
    tick.current += delta;
    if (tick.current > 0.5) {
      tick.current = 0;
      const p = pose.current;
      const close = !!p && Math.hypot(p.x - berth.x, p.z - berth.z) < MOORING_SIGHT;
      if (close !== near) setNear(close);
    }
    // The drydock model is hundreds of parts: after its own first frames have
    // placed everything, fold it into one mesh and unmount the parts.
    if (near && !baked && source.current && ++frames.current > 3) {
      const next = bakeGroup(source.current);
      // Development-only: lets a check read what the berth costs to draw.
      if (import.meta.env.DEV) (window as unknown as Record<string, unknown>)["__bwMoored"] = { triangles: (next?.getAttribute("position").count ?? 0) / 3, x: berth.x, z: berth.z };
      setBaked(next);
    }
    const node = group.current;
    if (node) {
      node.position.y = waterSurfaceY(berth.x, berth.z) + Math.sin(clock.elapsedTime * 1.1) * unit * 0.04;
      node.rotation.z = Math.sin(clock.elapsedTime * 0.7) * 0.015;
    }
  });
  if (!hull || !berth || !near) return null;
  // Studio bow points +x; Oasis rides face +z at yaw 0.
  return (
    <group ref={group} position={[berth.x, waterSurfaceY(berth.x, berth.z), berth.z]} rotation={[0, berth.yaw, 0]}>
      <group rotation={[0, -Math.PI / 2, 0]} scale={(fit * unit) / U}>
        {baked ? (
          <mesh geometry={baked} dispose={null}>
            <meshLambertMaterial vertexColors side={THREE.DoubleSide} />
          </mesh>
        ) : (
          <group ref={source} visible={false}>
            <Vessel hull={hull} mode="solid" exploded={false} />
          </group>
        )}
      </group>
    </group>
  );
}
