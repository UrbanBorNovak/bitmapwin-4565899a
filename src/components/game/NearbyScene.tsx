import { useRef, useState, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";

/** Cull before mounting: hidden distant models must not fetch or parse GLTF. */
export function NearbyScene({ x, z, radius, overview = false, children }: { x: number; z: number; radius: number; overview?: boolean; children: ReactNode }) {
  const [near, setNear] = useState(overview);
  const next = useRef(0);
  useFrame(({ camera }) => {
    const now = performance.now();
    if (now < next.current) return;
    next.current = now + 250;
    const visible = overview || Math.hypot(camera.position.x - x, camera.position.z - z) <= radius + (near ? 8 : 0);
    if (visible !== near) setNear(visible);
  });
  return near ? children : null;
}