/**
 * Display-only: folds every visible mesh under a group into one vertex-coloured
 * geometry in the group's own space, so a many-part model costs a single draw.
 * Textures, lines and see-through parts are left out.
 */
import * as THREE from "three";

type Tinted = THREE.Material & { color?: THREE.Color; wireframe?: boolean };

function hiddenBelow(node: THREE.Object3D, root: THREE.Object3D) {
  for (let n: THREE.Object3D | null = node; n && n !== root; n = n.parent) if (!n.visible) return true;
  return false;
}

export function bakeGroup(root: THREE.Object3D): THREE.BufferGeometry | null {
  root.updateWorldMatrix(true, true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const m = new THREE.Matrix4();
  const inst = new THREE.Matrix4();
  const nm = new THREE.Matrix3();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const tint = new THREE.Color();
  const instTint = new THREE.Color();

  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || hiddenBelow(mesh, root)) return;
    const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as Tinted | undefined;
    if (!material || !material.visible || material.wireframe || (material.transparent && material.opacity < 0.6)) return;
    const geometry = mesh.geometry;
    const pos = geometry.getAttribute("position");
    if (!pos) return;
    if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
    const nor = geometry.getAttribute("normal")!;
    const index = geometry.getIndex();
    const count = index ? index.count : pos.count;
    const instanced = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh) : null;
    const copies = instanced ? instanced.count : 1;
    for (let c = 0; c < copies; c++) {
      m.multiplyMatrices(toRoot, mesh.matrixWorld);
      tint.copy(material.color ?? tint.set(0xffffff));
      if (instanced) {
        instanced.getMatrixAt(c, inst);
        m.multiply(inst);
        if (instanced.instanceColor) { instanced.getColorAt(c, instTint); tint.multiply(instTint); }
      }
      nm.getNormalMatrix(m);
      for (let i = 0; i < count; i++) {
        const k = index ? index.getX(i) : i;
        v.fromBufferAttribute(pos, k).applyMatrix4(m);
        n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
        positions.push(v.x, v.y, v.z);
        normals.push(n.x, n.y, n.z);
        colors.push(tint.r, tint.g, tint.b);
      }
    }
  });
  if (positions.length === 0) return null;
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  out.computeBoundingSphere();
  return out;
}
