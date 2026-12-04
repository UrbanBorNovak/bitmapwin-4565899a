import { describe, expect, it } from "vitest";
import { ARCHETYPES } from "./shipyard";
import { binaryStl, inspectPrintMesh, printHull } from "./shipyard-print";
import { FLEET_SECTIONS } from "./shipyard-modules";

describe("Physical hull STL solids", () => {
  for (const hull of ARCHETYPES) it(`${hull.name}: whole and three capped sections are closed and oriented`, () => {
    for (const part of ["whole", ...FLEET_SECTIONS.map((s) => s.id)] as const) {
      const mesh = printHull(hull, 100, part), r = inspectPrintMesh(mesh);
      expect(r.valid).toBe(true);
      expect(r.boundaryEdges).toBe(0);
      expect(r.nonManifoldEdges).toBe(0);
      expect(r.windingErrors).toBe(0);
      expect(r.degenerateFaces).toBe(0);
      const fraction = FLEET_SECTIONS.find((s) => s.id === part);
      expect(r.boundsMm[0]).toBeCloseTo(hull.loa * 10 * (fraction ? fraction.to - fraction.from : 1), 3);
      const stl = binaryStl(mesh);
      expect(stl.byteLength).toBe(84 + 50 * mesh.faces.length);
      expect(new DataView(stl).getUint32(80, true)).toBe(mesh.faces.length);
    }
  });
  it("scales dimensions and volume without using appearance or equipment inputs", () => {
    const hull = ARCHETYPES[0]; if (!hull) throw new Error("No hull fixture");
    const a = inspectPrintMesh(printHull(hull, 100)), b = inspectPrintMesh(printHull({ ...hull, decks: 5, masts: 3, type: "naval" }, 200));
    expect(b.boundsMm[0]).toBeCloseTo(a.boundsMm[0] / 2, 5);
    expect(b.volumeMm3).toBeCloseTo(a.volumeMm3 / 8, 3);
  });
  it("refuses invalid scale and damaged meshes", () => {
    const hull = ARCHETYPES[0]; if (!hull) throw new Error("No hull fixture");
    for (const s of [0, -1, NaN, Infinity, 1001]) expect(() => printHull(hull, s)).toThrow();
    const mesh = printHull(hull, 100); mesh.faces.pop();
    expect(inspectPrintMesh(mesh).valid).toBe(false);
    expect(() => binaryStl(mesh)).toThrow();
  });
  it("carrier keel vertices survive standard slicer welding at 1:400", () => {
    const carrier = ARCHETYPES.find((h) => h.name === "Citadel Carrier");
    if (!carrier) throw new Error("Missing carrier fixture");
    const mesh = printHull(carrier, 400);
    const welded = new Set(mesh.vertices.map((p) => p.map((v) => Math.round(v * 1e8)).join(",")));
    expect(welded.size).toBe(mesh.vertices.length);
  });
});