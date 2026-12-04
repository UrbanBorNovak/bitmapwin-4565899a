/**
 * The Shipyard vessel you test-sail in the Oasis: the same procedural hull,
 * outfitting, bays and propulsion as the drydock, scaled to its ride length.
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Vessel, U } from "@/components/shipyard/ShipyardDrydock";
import type { Hull } from "@/lib/shipyard";
import type { PlayerState } from "@/lib/player-state";
import { MOVE } from "@/lib/player-state";
import { vehicle, type RideSpec } from "@/lib/world-vehicle";
import { waterSurfaceY } from "@/lib/world-terrain";

export function ShipyardRideModel({ unit, pose, driving, ride, hull }: {
  unit: number;
  pose: React.RefObject<PlayerState | null>;
  driving: boolean;
  ride: RideSpec;
  hull: Hull;
}) {
  const group = useRef<THREE.Group>(null);
  const lean = useRef(0);
  useFrame(({ clock }, raw) => {
    const delta = Math.min(raw, 0.05);
    const node = group.current;
    if (!node) return;
    const p = pose.current;
    const swell = Math.sin(clock.elapsedTime * 1.4) * unit * 0.05;
    let speed = 0;
    if (driving && p) {
      speed = Math.hypot(p.vx, p.vz);
      node.position.set(p.x, waterSurfaceY(p.x, p.z) + swell, p.z);
      node.rotation.y = p.yaw;
      vehicle.x = p.x; vehicle.z = p.z; vehicle.y = 0; vehicle.yaw = p.yaw;
      const sway = -(p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw));
      lean.current += (sway * ride.lean - lean.current) * (1 - Math.exp(-6 * delta));
      node.rotation.z = THREE.MathUtils.clamp(lean.current, -0.08, 0.08);
    } else {
      node.position.set(vehicle.x, waterSurfaceY(vehicle.x, vehicle.z) + swell, vehicle.z);
      node.rotation.set(0, vehicle.yaw, 0);
    }
    const target = driving ? THREE.MathUtils.clamp(speed / (MOVE.walkSpeed * ride.speed * 0.9), 0, 1) : 0;
    vehicle.rush += (target - vehicle.rush) * (1 - Math.exp(-5 * delta));
  });
  // Studio bow points +x; Oasis rides face +z at yaw 0.
  return (
    <group ref={group}>
      <group rotation={[0, -Math.PI / 2, 0]} scale={(ride.fit * unit) / U}>
        <Vessel hull={hull} mode="solid" exploded={false} />
      </group>
    </group>
  );
}
