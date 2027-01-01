import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { bakeGroup } from "./bake-group";

describe("bakeGroup", () => {
  it("folds placed, instanced and coloured meshes into one geometry and skips hidden ones", () => {
    const root = new THREE.Group();
    root.position.set(100, 0, 0);
    const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: "#ff0000" }));
    a.position.set(5, 0, 0);
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial(), 2);
    inst.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, 10, 0));
    inst.setMatrixAt(1, new THREE.Matrix4().makeTranslation(0, 20, 0));
    const hidden = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    hidden.visible = false;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.2 }));
    root.add(a, inst, hidden, glass);
    const g = bakeGroup(root)!;
    expect(g.getAttribute("position").count).toBe(36 * 3);
    g.computeBoundingBox();
    // In the root's own space: the root's world offset is not baked in.
    expect(g.boundingBox!.max.x).toBeCloseTo(5.5);
    expect(g.boundingBox!.max.y).toBeCloseTo(20.5);
    expect(g.getAttribute("color").getX(0)).toBeCloseTo(1);
    expect(g.getAttribute("color").getY(0)).toBeCloseTo(0);
  });
  it("returns null for an empty group", () => {
    expect(bakeGroup(new THREE.Group())).toBeNull();
  });
});
