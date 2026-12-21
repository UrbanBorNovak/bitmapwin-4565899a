/**
 * LANDMARK MODELS — the four Slovenian landmarks that get a model of their
 * own instead of the generic monument: the Aljaž Tower on Triglav, the
 * Church of the Assumption on Bled Island, Ljubljana Castle and the bell
 * tower of St George's in Piran.
 *
 * Each is described as a list of plain parts (north is -z, east is +x, the
 * ground is y = 0) and merged into ONE vertex-coloured geometry, so a
 * landmark costs a single draw call however detailed it is.
 */
import * as THREE from "three";

type V3 = readonly [number, number, number];
type Shape = "box" | "gable" | "hip" | "taper" | "drum" | "cone" | "oct" | "octcone" | "ball" | "mound";

interface Part {
  shape: Shape;
  /** Centre of the part. */
  at: V3;
  size: V3;
  color: string;
  /** Quarter-turn style rotation about the vertical axis, in radians. */
  turn?: number;
  /** Points the part's own vertical axis along this direction (cables). */
  along?: V3;
}

export interface LandmarkModel {
  geometry: THREE.BufferGeometry;
  /** Highest point above the ground, in monument units. */
  height: number;
  /** Furthest reach from the centre, in monument units. */
  reach: number;
  triangles: number;
}

/** Place ids (slovenia-places.ts) that have a model here. */
export const LANDMARK_IDS = ["triglav", "bled-island", "ljubljana", "piran"] as const;
export type LandmarkId = (typeof LANDMARK_IDS)[number];

const R = Math.SQRT1_2;

function gablePrism() {
  // Ridge runs along z; one unit wide, high and long.
  const a = [-0.5, -0.5, -0.5], b = [0.5, -0.5, -0.5], c = [0, 0.5, -0.5];
  const d = [-0.5, -0.5, 0.5], e = [0.5, -0.5, 0.5], f = [0, 0.5, 0.5];
  const faces = [d, e, f, b, a, c, a, d, f, a, f, c, e, b, c, e, c, f, a, b, e, a, e, d];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(faces.flat(), 3));
  return geometry;
}

let shapes: Record<Shape, THREE.BufferGeometry> | null = null;
function unitShapes() {
  shapes ??= {
    box: new THREE.BoxGeometry(1, 1, 1),
    gable: gablePrism(),
    hip: new THREE.ConeGeometry(R, 1, 4).rotateY(Math.PI / 4),
    taper: new THREE.CylinderGeometry(R * 0.45, R, 1, 4).rotateY(Math.PI / 4),
    drum: new THREE.CylinderGeometry(0.5, 0.5, 1, 18),
    cone: new THREE.ConeGeometry(0.5, 1, 18),
    oct: new THREE.CylinderGeometry(0.5, 0.5, 1, 8).rotateY(Math.PI / 8),
    octcone: new THREE.ConeGeometry(0.5, 1, 8).rotateY(Math.PI / 8),
    ball: new THREE.SphereGeometry(0.5, 10, 7),
    mound: new THREE.CylinderGeometry(0.4, 0.5, 1, 20),
  };
  return shapes;
}

const WALL = "#f0ebde";
const CREAM = "#e2d6bd";
const STONE = "#b9b4a6";
const ROCK = "#9c9a93";
const ROCK_DARK = "#7f7d78";
const TILE = "#b8452f";
const TILE_DARK = "#9a3826";
const SLATE = "#4a4541";
const STEEL = "#8d979d";
const STEEL_DARK = "#69737a";
const DARK = "#2a2623";
const GOLD = "#d9a934";
const TURF = "#4f8a45";
const PINE = "#2f5d3a";
const LEAF = "#4c8a48";
const WOOD = "#7a5a3c";
const SPIRE = "#9aa79c";

/** A small builder: every helper takes the BASE height, not the centre. */
function kit() {
  const parts: Part[] = [];
  const put = (shape: Shape) =>
    (x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn = 0) => {
      parts.push({ shape, at: [x, y + h / 2, z], size: [w, h, d], color, turn });
    };
  return {
    parts,
    box: put("box"),
    /** `w` across the roof, `d` along the ridge; `turn` of a quarter lays the ridge east-west. */
    gable: put("gable"),
    hip: put("hip"),
    taper: put("taper"),
    drum: put("drum"),
    cone: put("cone"),
    oct: put("oct"),
    octcone: put("octcone"),
    ball: put("ball"),
    mound: put("mound"),
    /** A thin strut from one point to another. */
    strut(from: V3, to: V3, thick: number, color: string) {
      const along: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
      parts.push({
        shape: "box",
        at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2],
        size: [thick, Math.hypot(...along), thick],
        color,
        along,
      });
    },
  };
}

const QUARTER = Math.PI / 2;

/** The Aljaž Tower: a riveted steel drum with a conical roof and a tin flag, stayed by cables on the summit rock. */
function aljazTower() {
  const k = kit();
  k.box(0, 0, 0, 0.56, 0.05, 0.46, ROCK, 0.3);
  k.box(0.14, 0, -0.1, 0.32, 0.09, 0.26, ROCK_DARK, 0.9);
  k.box(-0.16, 0, 0.12, 0.26, 0.07, 0.22, ROCK, -0.4);
  k.box(-0.02, 0, 0, 0.3, 0.1, 0.3, ROCK_DARK, 0.15);
  const y = 0.1;
  k.drum(0, y, 0, 0.3, 0.025, 0.3, STEEL_DARK);
  k.drum(0, y + 0.025, 0, 0.26, 0.33, 0.26, STEEL);
  k.drum(0, y + 0.13, 0, 0.268, 0.012, 0.268, STEEL_DARK);
  k.drum(0, y + 0.25, 0, 0.268, 0.012, 0.268, STEEL_DARK);
  k.drum(0, y + 0.355, 0, 0.31, 0.02, 0.31, STEEL_DARK);
  k.cone(0, y + 0.375, 0, 0.31, 0.17, 0.31, STEEL_DARK);
  k.drum(0, y + 0.53, 0, 0.014, 0.17, 0.014, DARK);
  k.ball(0, y + 0.535, 0, 0.035, 0.035, 0.035, STEEL);
  k.box(0.05, y + 0.63, 0, 0.09, 0.055, 0.006, STEEL);
  // Door to the south, name plate above it, portholes on the other sides.
  k.box(0, y + 0.03, 0.128, 0.08, 0.2, 0.014, DARK);
  k.box(0, y + 0.27, 0.13, 0.11, 0.035, 0.01, WALL);
  k.box(0.13, y + 0.2, 0, 0.012, 0.045, 0.045, DARK);
  k.box(-0.13, y + 0.2, 0, 0.012, 0.045, 0.045, DARK);
  k.box(0, y + 0.2, -0.13, 0.045, 0.045, 0.012, DARK);
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    k.strut([dx * 0.1, y + 0.36, dz * 0.1], [dx * 0.3, 0.04, dz * 0.3], 0.008, DARK);
    k.box(dx * 0.3, 0, dz * 0.3, 0.04, 0.05, 0.04, ROCK_DARK);
  }
  return k.parts;
}

/** Bled Island: the white church, its free-standing bell tower, the 99 steps down to the dock and the island's trees. */
function bledIsland() {
  const k = kit();
  k.mound(0, -0.075, 0, 0.92, 0.075, 0.92, TURF);
  // Nave, east apse and tall west front.
  k.box(0.02, 0, -0.06, 0.3, 0.15, 0.14, WALL);
  k.gable(0.02, 0.15, -0.06, 0.16, 0.085, 0.32, TILE, QUARTER);
  k.oct(0.19, 0, -0.06, 0.13, 0.14, 0.13, WALL);
  k.octcone(0.19, 0.14, -0.06, 0.15, 0.08, 0.15, TILE_DARK);
  k.box(-0.14, 0, -0.06, 0.03, 0.2, 0.15, WALL);
  k.gable(-0.14, 0.2, -0.06, 0.15, 0.05, 0.03, WALL, QUARTER);
  k.box(-0.157, 0, -0.06, 0.006, 0.07, 0.04, DARK);
  k.box(0.04, 0, 0.03, 0.1, 0.1, 0.05, WALL);
  k.gable(0.04, 0.1, 0.03, 0.11, 0.04, 0.06, TILE);
  for (const x of [-0.07, 0.11]) k.box(x, 0.05, 0.011, 0.022, 0.06, 0.006, DARK);
  for (const x of [-0.07, 0.02, 0.11]) k.box(x, 0.05, -0.131, 0.022, 0.06, 0.006, DARK);
  // Bell tower, standing apart to the south-west.
  const tx = -0.13, tz = 0.12;
  k.box(tx, 0, tz, 0.085, 0.4, 0.085, WALL);
  k.box(tx, 0.4, tz, 0.1, 0.012, 0.1, STONE);
  k.box(tx, 0.412, tz, 0.085, 0.085, 0.085, WALL);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    k.box(tx + dx * 0.043, 0.425, tz + dz * 0.043, dx ? 0.006 : 0.032, 0.055, dz ? 0.006 : 0.032, DARK);
    k.box(tx + dx * 0.043, 0.33, tz + dz * 0.043, dx ? 0.006 : 0.03, 0.03, dz ? 0.006 : 0.03, SLATE);
  }
  k.box(tx, 0.497, tz, 0.1, 0.012, 0.1, STONE);
  k.taper(tx, 0.509, tz, 0.1, 0.06, 0.1, SLATE);
  k.box(tx, 0.569, tz, 0.04, 0.035, 0.04, WALL);
  k.hip(tx, 0.604, tz, 0.055, 0.15, 0.055, SLATE);
  k.ball(tx, 0.75, tz, 0.022, 0.022, 0.022, GOLD);
  // The 99 steps from the south dock.
  for (let i = 0; i < 9; i++) k.box(0.07, -0.075, 0.2 + i * 0.026, 0.075, 0.075 - i * 0.0075, 0.026, STONE);
  k.box(0.07, -0.075, 0.455, 0.14, 0.014, 0.05, WOOD);
  // Provost's house and the chaplain's house.
  k.box(0.21, 0, 0.11, 0.13, 0.09, 0.085, WALL);
  k.gable(0.21, 0.09, 0.11, 0.1, 0.05, 0.14, TILE, QUARTER);
  k.box(-0.25, 0, -0.03, 0.075, 0.07, 0.1, WALL);
  k.hip(-0.25, 0.07, -0.03, 0.085, 0.045, 0.11, TILE_DARK);
  // Trees round the shore, leaving the stairway clear.
  for (let i = 0; i < 13; i++) {
    const angle = 0.95 + (i / 13) * (Math.PI * 2 - 0.9);
    const r = 0.3 + (i % 3) * 0.022;
    const x = Math.sin(angle) * r, z = Math.cos(angle) * r;
    if (i % 2) k.cone(x, -0.01, z, 0.075, 0.15 + (i % 4) * 0.012, 0.075, PINE);
    else k.ball(x, 0.005, z, 0.09, 0.085, 0.09, LEAF);
  }
  return k.parts;
}

/** Ljubljana Castle: wings round the courtyard on the castle hill, the battlemented Outlook Tower with the city flag, and the corner towers. */
function ljubljanaCastle() {
  const k = kit();
  k.mound(0, -0.04, 0, 1.2, 0.1, 1.05, TURF);
  const y = 0.06;
  k.box(0, y, 0, 0.52, 0.008, 0.44, STONE);
  // Wings.
  k.box(0.02, y, -0.26, 0.6, 0.16, 0.12, WALL);
  k.gable(0.02, y + 0.16, -0.26, 0.14, 0.07, 0.62, TILE, QUARTER);
  k.box(-0.02, y, 0.26, 0.5, 0.14, 0.12, WALL);
  k.gable(-0.02, y + 0.14, 0.26, 0.14, 0.065, 0.52, TILE, QUARTER);
  k.box(0.3, y, 0, 0.12, 0.15, 0.42, WALL);
  k.gable(0.3, y + 0.15, 0, 0.14, 0.07, 0.44, TILE_DARK);
  k.box(-0.3, y, 0.05, 0.12, 0.15, 0.34, WALL);
  k.gable(-0.3, y + 0.15, 0.05, 0.14, 0.07, 0.36, TILE_DARK);
  // Windows along the outer walls and the gate in the south wing.
  for (let i = -3; i <= 3; i++) k.box(0.02 + i * 0.08, y + 0.075, -0.321, 0.026, 0.045, 0.006, DARK);
  for (let i = -2; i <= 2; i++) if (i) k.box(-0.02 + i * 0.085, y + 0.07, 0.321, 0.026, 0.04, 0.006, DARK);
  k.box(-0.02, y, 0.321, 0.06, 0.085, 0.008, DARK);
  for (let i = -2; i <= 2; i++) k.box(0.361, y + 0.075, i * 0.075, 0.006, 0.045, 0.026, DARK);
  for (let i = -1; i <= 1; i++) k.box(-0.361, y + 0.075, 0.07 + i * 0.085, 0.006, 0.045, 0.026, DARK);
  // The Outlook Tower with battlements, clock and flag.
  const tx = -0.3, tz = -0.22, top = y + 0.5;
  k.box(tx, y, tz, 0.14, 0.5, 0.14, CREAM);
  k.box(tx, top, tz, 0.165, 0.02, 0.165, STONE);
  for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
    if (dx || dz) k.box(tx + dx * 0.065, top + 0.02, tz + dz * 0.065, 0.032, 0.035, 0.032, CREAM);
  }
  k.box(tx + 0.071, top - 0.1, tz, 0.006, 0.05, 0.05, SLATE);
  k.box(tx, top - 0.1, tz + 0.071, 0.05, 0.05, 0.006, SLATE);
  for (const h of [0.14, 0.26]) k.box(tx, y + h, tz + 0.071, 0.02, 0.045, 0.006, DARK);
  k.drum(tx, top + 0.02, tz, 0.01, 0.22, 0.01, DARK);
  k.box(tx + 0.055, top + 0.205, tz, 0.1, 0.03, 0.006, WALL);
  k.box(tx + 0.055, top + 0.175, tz, 0.1, 0.03, 0.006, "#2f8a4a");
  // Round tower, pentagonal tower and the chapel turret.
  k.drum(0.3, y, 0.25, 0.18, 0.23, 0.18, WALL);
  k.cone(0.3, y + 0.23, 0.25, 0.21, 0.13, 0.21, TILE);
  k.oct(0.33, y, -0.25, 0.16, 0.21, 0.16, WALL);
  k.octcone(0.33, y + 0.21, -0.25, 0.185, 0.11, 0.185, TILE);
  k.box(0.08, y + 0.2, -0.26, 0.04, 0.07, 0.04, WALL);
  k.hip(0.08, y + 0.27, -0.26, 0.052, 0.08, 0.052, SLATE);
  // Trees on the hill.
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + 0.3;
    k.ball(Math.sin(angle) * 0.54, -0.01, Math.cos(angle) * 0.47, 0.1, 0.1, 0.1, i % 3 ? LEAF : PINE);
  }
  return k.parts;
}

/** Piran: the Venetian bell tower with the archangel on its spire, St George's Church beside it and the baptistery. */
function piranBellTower() {
  const k = kit();
  k.box(0.07, -0.04, 0.05, 0.66, 0.04, 0.56, STONE);
  // The campanile.
  const tx = -0.16, tz = -0.02;
  k.box(tx, 0, tz, 0.16, 0.03, 0.16, STONE);
  k.box(tx, 0.03, tz, 0.12, 0.62, 0.12, CREAM);
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) k.box(tx + dx * 0.056, 0.03, tz + dz * 0.056, 0.024, 0.62, 0.024, WALL);
  for (let i = 0; i < 5; i++) k.box(tx, 0.12 + i * 0.1, tz + 0.061, 0.014, 0.04, 0.006, DARK);
  k.box(tx, 0.03, tz + 0.062, 0.035, 0.06, 0.006, DARK);
  k.box(tx, 0.65, tz, 0.15, 0.018, 0.15, STONE);
  k.box(tx, 0.668, tz, 0.12, 0.12, 0.12, CREAM);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    for (const side of [-1, 1]) {
      k.box(
        tx + dx * 0.061 + (dz ? side * 0.027 : 0), 0.685, tz + dz * 0.061 + (dx ? side * 0.027 : 0),
        dx ? 0.006 : 0.03, 0.08, dz ? 0.006 : 0.03, DARK,
      );
    }
  }
  k.box(tx, 0.788, tz, 0.155, 0.018, 0.155, STONE);
  k.oct(tx, 0.806, tz, 0.11, 0.07, 0.11, CREAM);
  k.oct(tx, 0.876, tz, 0.125, 0.012, 0.125, STONE);
  k.octcone(tx, 0.888, tz, 0.115, 0.26, 0.115, SPIRE);
  // Archangel Michael, the weather vane.
  k.ball(tx, 1.14, tz, 0.028, 0.028, 0.028, GOLD);
  k.box(tx, 1.165, tz, 0.014, 0.05, 0.014, GOLD);
  k.box(tx, 1.185, tz, 0.07, 0.022, 0.006, GOLD);
  // St George's Church.
  k.box(0.16, 0, -0.02, 0.38, 0.2, 0.2, WALL);
  k.gable(0.16, 0.2, -0.02, 0.22, 0.09, 0.4, TILE, QUARTER);
  k.box(0.16, 0, 0.09, 0.05, 0.27, 0.02, WALL);
  for (const x of [0.03, 0.29]) k.box(x, 0, 0.09, 0.035, 0.21, 0.02, CREAM);
  k.gable(0.16, 0.2, 0.09, 0.3, 0.07, 0.02, WALL);
  k.box(0.16, 0, 0.102, 0.045, 0.085, 0.006, DARK);
  k.ball(0.16, 0.14, 0.1, 0.04, 0.04, 0.012, DARK);
  for (const x of [0.05, 0.27]) k.box(x, 0.08, 0.082, 0.024, 0.06, 0.006, DARK);
  for (const x of [0.04, 0.16, 0.28]) k.box(x, 0.09, -0.121, 0.026, 0.06, 0.006, DARK);
  k.oct(0.36, 0, -0.02, 0.14, 0.17, 0.14, WALL);
  k.octcone(0.36, 0.17, -0.02, 0.16, 0.07, 0.16, TILE_DARK);
  // The octagonal baptistery and the cypresses on the terrace.
  k.oct(-0.12, 0, 0.21, 0.15, 0.11, 0.15, WALL);
  k.octcone(-0.12, 0.11, 0.21, 0.17, 0.06, 0.17, TILE);
  k.box(-0.12, 0, 0.286, 0.03, 0.06, 0.006, DARK);
  for (const [x, z] of [[0.3, 0.24], [0.2, 0.27], [-0.2, -0.18], [0.38, 0.2]] as const) {
    k.cone(x, 0, z, 0.045, 0.2, 0.045, PINE);
  }
  return k.parts;
}

const RECIPES: Record<LandmarkId, () => Part[]> = {
  triglav: aljazTower,
  "bled-island": bledIsland,
  ljubljana: ljubljanaCastle,
  piran: piranBellTower,
};

const UP = new THREE.Vector3(0, 1, 0);

function merge(parts: Part[]): LandmarkModel {
  const unit = unitShapes();
  const positions: number[] = [];
  const colors: number[] = [];
  const matrix = new THREE.Matrix4();
  const spin = new THREE.Quaternion();
  const point = new THREE.Vector3();
  const tint = new THREE.Color();
  let height = 0;
  let reach = 0;
  for (const part of parts) {
    if (part.along) spin.setFromUnitVectors(UP, point.set(...part.along).normalize());
    else spin.setFromAxisAngle(UP, part.turn ?? 0);
    matrix.compose(new THREE.Vector3(...part.at), spin, new THREE.Vector3(...part.size));
    const shape = unit[part.shape];
    const source = shape.index ? shape.toNonIndexed() : shape;
    const at = source.getAttribute("position");
    tint.set(part.color);
    for (let i = 0; i < at.count; i++) {
      point.fromBufferAttribute(at, i).applyMatrix4(matrix);
      positions.push(point.x, point.y, point.z);
      colors.push(tint.r, tint.g, tint.b);
      height = Math.max(height, point.y);
      reach = Math.max(reach, Math.hypot(point.x, point.z));
    }
    if (source !== shape) source.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, height, reach, triangles: positions.length / 9 };
}

const built = new Map<LandmarkId, LandmarkModel>();

export function isLandmark(id: string): id is LandmarkId {
  return (LANDMARK_IDS as readonly string[]).includes(id);
}

/** The merged model of one landmark, built once and shared. */
export function landmarkModel(id: LandmarkId): LandmarkModel {
  let model = built.get(id);
  if (!model) {
    model = merge(RECIPES[id]());
    built.set(id, model);
  }
  return model;
}
