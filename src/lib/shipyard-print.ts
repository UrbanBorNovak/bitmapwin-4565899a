import { ShapeUtils, Vector2 } from "three";
import { normalizeHull, type Hull } from "./shipyard";
import { hullLines } from "./shipyard-lines";
import { FLEET_SECTIONS, type SectionId } from "./shipyard-modules";

type Point = [number, number, number];
type Face = [number, number, number];
export type PrintPart = "whole" | SectionId;
export type PrintMesh = { vertices: Point[]; faces: Face[] };
const point = (m: PrintMesh, i: number): Point => {
  const p = m.vertices[i];
  if (!p) throw new Error("Missing mesh vertex");
  return p;
};
function normal(a: Point, b: Point, c: Point): Point {
  const u = b.map((v, i) => v - (a[i] ?? 0)), v = c.map((n, i) => n - (a[i] ?? 0));
  return [(u[1] ?? 0) * (v[2] ?? 0) - (u[2] ?? 0) * (v[1] ?? 0), (u[2] ?? 0) * (v[0] ?? 0) - (u[0] ?? 0) * (v[2] ?? 0), (u[0] ?? 0) * (v[1] ?? 0) - (u[1] ?? 0) * (v[0] ?? 0)];
}

/** Physical offset solid, not the appearance-only drydock. STL coordinates are mm, Z up. */
export function printHull(input: Hull, denominator: number, part: PrintPart = "whole"): PrintMesh {
  if (!Number.isFinite(denominator) || denominator < 1 || denominator > 1000) throw new Error("Scale must be between 1:1 and 1:1,000");
  const h = normalizeHull(input), hb = hullLines(h).halfBreadth;
  const section = FLEET_SECTIONS.find((s) => s.id === part);
  if (part !== "whole" && !section) throw new Error("Unknown hull section");
  const from = section?.from ?? 0, to = section?.to ?? 1, scale = 1000 / denominator;
  const mesh: PrintMesh = { vertices: [], faces: [] }, weld = new Map<string, number>();
  const vertex = (p: Point) => {
    // Float32 is the actual binary STL precision. Weld after conversion, before validation.
    const rounded = p.map(Math.fround) as Point;
    const key = rounded.join(",");
    const old = weld.get(key);
    if (old !== undefined) return old;
    const id = mesh.vertices.length; mesh.vertices.push(rounded); weld.set(key, id); return id;
  };
  const face = (a: number, b: number, c: number) => {
    if (a === b || b === c || c === a) return;
    const pa = point(mesh, a), pb = point(mesh, b), pc = point(mesh, c);
    // The offset table is zero below the rising keel; these collapsed sheets
    // are not part of the volume boundary (port/starboard otherwise duplicate).
    if (pa[1] === 0 && pb[1] === 0 && pc[1] === 0) return;
    const n = normal(pa, pb, pc);
    if (Math.hypot(...n) === 0) return;
    mesh.faces.push([a, b, c]);
  };
  const rings: number[][] = [];
  const along = Math.max(12, Math.round(120 * (to - from))), levels = 48;
  for (let i = 0; i <= along; i++) {
    const u = from + (to - from) * i / along;
    // The mathematical stem collapses to a line. Sample immediately inboard
    // and cap at the stated LOA instead: a minute flat tip, not a pinched solid.
    const sampleU = Math.min(u, 1 - 0.00001);
    let bottom = 0;
    if (hb(sampleU, 0) === 0) {
      let lo = 0, hi = 1;
      // Find the first nonzero portion, including the bulb's lower boundary.
      for (let k = 1; k <= 1000; k++) if (hb(sampleU, k / 1000) > 0) { hi = k / 1000; lo = (k - 1) / 1000; break; }
      for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (hb(sampleU, mid) > 0) hi = mid; else lo = mid; }
      bottom = lo;
    }
    const ring: number[] = [];
    for (const side of [1, -1]) for (let j = 0; j <= levels; j++) {
      const fraction = side === 1 ? j / levels : 1 - j / levels;
      const z = bottom + (1 - bottom) * fraction;
      // A microscopic neck avoids zero-thickness pinches between bulb and bow.
      const keelBreadth = hb(sampleU, bottom);
      const breadth = fraction === 0 ? (keelBreadth < 0.0000001 ? 0 : keelBreadth) : Math.max(hb(sampleU, z), 0.0000001);
      ring.push(vertex([(u - from) * h.loa * scale, side * breadth * h.beam * scale / 2, z * h.depth * scale]));
    }
    rings.push(ring);
  }
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1], b = rings[i];
    if (!a || !b) continue;
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length;
      const aj = a[j], ak = a[k], bj = b[j], bk = b[k];
      if (aj === undefined || ak === undefined || bj === undefined || bk === undefined) continue;
      face(aj, bk, bj); face(aj, ak, bk);
    }
  }
  for (const [ring, reverse] of [[rings[0], false], [rings.at(-1), true]] as const) {
    if (!ring) continue;
    const ids = ring.filter((id, i) => id !== ring[(i + 1) % ring.length]);
    const contour = ids.map((id) => { const p = point(mesh, id); return new Vector2(p[1], p[2]); });
    for (const triangle of ShapeUtils.triangulateShape(contour, [])) {
      const a = ids[triangle[0] ?? -1], b = ids[triangle[1] ?? -1], c = ids[triangle[2] ?? -1];
      if (a === undefined || b === undefined || c === undefined) continue;
      if (reverse) face(a, b, c); else face(a, c, b);
    }
    // Earcut may omit collinear boundary points. Subdivide cap edges so the
    // cap and loft share exactly the same edge segments (no T-junctions).
    for (const id of ids) {
      const p = point(mesh, id);
      for (let t = 0; t < mesh.faces.length; t++) {
        const f = mesh.faces[t];
        if (!f || f.includes(id) || f.some((v) => point(mesh, v)[0] !== p[0])) continue;
        for (let e = 0; e < 3; e++) {
          const a = f[e], b = f[(e + 1) % 3], c = f[(e + 2) % 3];
          if (a === undefined || b === undefined || c === undefined) continue;
          const pa = point(mesh, a), pb = point(mesh, b);
          const cross = (p[1] - pa[1]) * (pb[2] - pa[2]) - (p[2] - pa[2]) * (pb[1] - pa[1]);
          const dot = (p[1] - pa[1]) * (p[1] - pb[1]) + (p[2] - pa[2]) * (p[2] - pb[2]);
          if (cross === 0 && dot < 0) {
            mesh.faces.splice(t, 1, [a, id, c], [id, b, c]); break;
          }
        }
      }
    }
  }
  // Keel is placed on the build plane; no decorative shear, rake or deck inset.
  const minZ = Math.min(...mesh.vertices.map((p) => p[2]));
  for (const p of mesh.vertices) p[2] = Math.fround(p[2] - minZ);
  const report = inspectPrintMesh(mesh);
  if (report.volumeMm3 < 0) for (const f of mesh.faces) [f[1], f[2]] = [f[2], f[1]];
  const checked = inspectPrintMesh(mesh);
  if (!checked.valid) throw new Error(`Hull export blocked: ${checked.boundaryEdges} open edges, ${checked.nonManifoldEdges} non-manifold edges, ${checked.windingErrors} winding errors`);
  return mesh;
}

export function inspectPrintMesh(mesh: PrintMesh) {
  const edges = new Map<string, { count: number; direction: number }>();
  let volumeMm3 = 0, areaMm2 = 0, degenerateFaces = 0;
  for (const f of mesh.faces) {
    const [a, b, c] = f.map((id) => point(mesh, id));
    if (!a || !b || !c) throw new Error("Incomplete face");
    const n = normal(a, b, c), area = Math.hypot(...n) / 2;
    areaMm2 += area; if (area === 0) degenerateFaces++;
    const cross = normal([0, 0, 0], b, c);
    volumeMm3 += (a[0] * cross[0] + a[1] * cross[1] + a[2] * cross[2]) / 6;
    for (let i = 0; i < 3; i++) {
      const x = f[i], y = f[(i + 1) % 3];
      if (x === undefined || y === undefined) continue;
      const key = `${Math.min(x, y)}:${Math.max(x, y)}`, e = edges.get(key) ?? { count: 0, direction: 0 };
      e.count++; e.direction += x < y ? 1 : -1; edges.set(key, e);
    }
  }
  const values = [...edges.values()];
  const boundaryEdges = values.filter((e) => e.count === 1).length;
  const nonManifoldEdges = values.filter((e) => e.count !== 2 && e.count !== 1).length;
  const windingErrors = values.filter((e) => e.count === 2 && e.direction !== 0).length;
  const boundsMm = [0, 1, 2].map((axis) => {
    const v = mesh.vertices.map((p) => p[axis] ?? 0); return Math.max(...v) - Math.min(...v);
  }) as Point;
  return { boundaryEdges, nonManifoldEdges, windingErrors, degenerateFaces, volumeMm3, areaMm2, boundsMm, triangles: mesh.faces.length,
    valid: mesh.faces.length > 0 && boundaryEdges === 0 && nonManifoldEdges === 0 && windingErrors === 0 && degenerateFaces === 0 && Number.isFinite(volumeMm3) && volumeMm3 > 0 };
}

export function binaryStl(mesh: PrintMesh): ArrayBuffer {
  if (!inspectPrintMesh(mesh).valid) throw new Error("Only closed, consistently oriented solids can be exported");
  const buffer = new ArrayBuffer(84 + mesh.faces.length * 50), view = new DataView(buffer);
  new Uint8Array(buffer, 0, 80).set(new TextEncoder().encode("BitmapWin hull prototype | millimetres | Z up | solid envelope"));
  view.setUint32(80, mesh.faces.length, true);
  mesh.faces.forEach((f, i) => {
    const a = point(mesh, f[0]), b = point(mesh, f[1]), c = point(mesh, f[2]), n = normal(a, b, c);
    const len = Math.hypot(...n);
    const values = [...n.map((v) => v / len), ...a, ...b, ...c];
    values.forEach((v, j) => view.setFloat32(84 + i * 50 + j * 4, v, true));
  });
  return buffer;
}