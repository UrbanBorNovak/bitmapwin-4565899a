/**
 * RIVER WATERS — the real rivers as water you can swim in. One ribbon of the
 * inscribed water surface follows each course at the river's own level (it
 * falls with the valley), built in chunks so only the stretches near the
 * visitor are drawn. The channel under it is cut by world-terrain from the
 * same stations, so the surface always sits in its bed.
 */
import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { patchSurface, surfaceUniforms, tickSurface } from "@/lib/onchain-surface";
import type { PlayerState } from "@/lib/player-state";
import { riverSheets } from "@/lib/slovenia-rivers";
import { isRiver } from "@/lib/world-sea";
import { RELIEF_PER_METRE, waterSurfaceY } from "@/lib/world-terrain";
import { Primitive } from "./Primitive";

const noRaycast = () => {};
const RIVER_BLUE = "#2f7f95";
const CHUNK = 24;

export const RiverWaters = memo(function RiverWaters({
  unit,
  pose,
}: {
  /** One avatar height in world units. */
  unit: number;
  pose: React.MutableRefObject<PlayerState | null>;
}) {
  const group = useRef<THREE.Group>(null);
  const uniforms = useMemo(() => surfaceUniforms(6.4, 1.5), []);
  const material = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(RIVER_BLUE),
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      side: THREE.DoubleSide,
      // Far away the coarse ground cannot hold a channel this narrow, so the
      // water is drawn a hair forward instead of flickering through the bed.
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -8,
    });
    patchSurface(mat, "water", uniforms, true);
    return mat;
  }, [uniforms]);
  const sheets = useMemo(
    () =>
      riverSheets(CHUNK, isRiver).map((positions) => {
        for (let i = 1; i < positions.length; i += 3) positions[i]! *= RELIEF_PER_METRE;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        geometry.computeVertexNormals();
        geometry.computeBoundingSphere();
        return geometry;
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  useEffect(
    () => () => {
      for (const geometry of sheets) geometry.dispose();
    },
    [sheets],
  );

  useFrame((_, delta) => {
    tickSurface(uniforms, delta);
    const player = pose.current;
    const node = group.current;
    if (!player || !node) return;
    const range = unit * 260;
    node.children.forEach((child, index) => {
      const sphere = sheets[index]?.boundingSphere;
      if (!sphere) return;
      child.visible = Math.hypot(player.x - sphere.center.x, player.z - sphere.center.z) < range + sphere.radius;
    });
  });

  return (
    <group ref={group} position-y={waterSurfaceY() + unit * 0.012}>
      {sheets.map((geometry, index) => (
        <mesh key={index} geometry={geometry} raycast={noRaycast} renderOrder={-2}>
          <Primitive object={material} attach="material" />
        </mesh>
      ))}
    </group>
  );
});
