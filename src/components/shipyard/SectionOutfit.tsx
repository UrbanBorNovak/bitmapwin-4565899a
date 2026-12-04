import { useEffect, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/** Cut continuous role outfits at the same stations as the hull; each slice moves with its block. */
export function SectionOutfit({ low, high, children }: { low: number; high: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const { gl } = useThree();
  const planes = useRef([new THREE.Plane(), new THREE.Plane()]);
  useEffect(() => {
    const group = ref.current;
    if (!group) return;
    gl.localClippingEnabled = true;
    const restore: (() => void)[] = [];
    group.traverse((object) => {
      if (!(object instanceof THREE.Mesh || object instanceof THREE.Line)) return;
      const original = object.material;
      const clone = (material: THREE.Material) => { const m = material.clone(); m.clippingPlanes = planes.current; m.clipShadows = true; return m; };
      const copy = Array.isArray(original) ? original.map(clone) : clone(original);
      object.material = copy;
      restore.push(() => { for (const m of Array.isArray(copy) ? copy : [copy]) m.dispose(); });
    });
    return () => restore.forEach((fn) => fn());
  }, [gl, children]);
  useFrame(() => {
    const group = ref.current;
    const [a, b] = planes.current;
    if (!group || !a || !b) return;
    group.updateWorldMatrix(true, false);
    a.set(new THREE.Vector3(1, 0, 0), -low).applyMatrix4(group.matrixWorld);
    b.set(new THREE.Vector3(-1, 0, 0), high).applyMatrix4(group.matrixWorld);
  });
  return <group ref={ref}>{children}</group>;
}