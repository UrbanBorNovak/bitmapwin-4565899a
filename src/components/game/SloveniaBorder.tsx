/**
 * SLOVENIA BORDER — the country's real border as a low curtain of light
 * standing on the land. It marks where Slovenia ends; it stops nobody, since
 * the BITMAP grid carries on over the neighbouring ground.
 */
import { memo, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { WORLD_CELL } from "@/lib/player-state";
import { borderPath } from "@/lib/slovenia-places";
import { groundY } from "@/lib/world-terrain";

const STEP = WORLD_CELL * 0.4;
const noRaycast = () => {};

export const SloveniaBorder = memo(function SloveniaBorder({ boost = 1 }: { boost?: number }) {
  // The live-data accent of the site theme.
  const [color, setColor] = useState("#55dbea");
  useEffect(() => {
    const value = getComputedStyle(document.documentElement).getPropertyValue("--signal").trim();
    if (value) setColor(value);
  }, []);
  const geometry = useMemo(() => {
    const path = borderPath(STEP);
    const count = path.length + 1;
    const rise = WORLD_CELL * 0.2 * boost;
    const position = new Float32Array(count * 2 * 3);
    const shade = new Float32Array(count * 2 * 3);
    const tint = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const [x, z] = path[i % path.length]!;
      const y = groundY(x, z);
      position.set([x, y - WORLD_CELL * 0.04, z, x, y + rise, z], i * 6);
      // Bright at the foot, fading to nothing at the top (additive).
      shade.set([tint.r, tint.g, tint.b, 0, 0, 0], i * 6);
    }
    const index: number[] = [];
    for (let i = 0; i < count - 1; i++) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(position, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(shade, 3));
    geo.setIndex(index);
    geo.computeBoundingSphere();
    return geo;
  }, [boost, color]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry} raycast={noRaycast} renderOrder={6}>
      <meshBasicMaterial
        vertexColors
        transparent
        opacity={0.45}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
        toneMapped={false}
        fog={false}
      />
    </mesh>
  );
});
