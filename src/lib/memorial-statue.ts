/**
 * IN MEMORIAM — a Land Forge piece for Milica Tešić (1987–2026).
 *
 * A voxel statue in the standard 11-kind palette: an officer in a blue beret
 * on a stepped stone plinth, her arms closed around two children in front of
 * her. It is an interpretation of the inscribed portrait, not a copy of its
 * pixels, and it is a free house piece: no price, no royalty, no reward.
 */
import type { BlockId } from "@/lib/voxel-world";
import type { TplBlock } from "@/lib/voxel-templates";

export const MEMORIAL_STATUE_ID = "memorial-milica";
export const MEMORIAL_STATUE_NAME = "In Memoriam · Milica Tešić";

type P3 = readonly [number, number, number];

/** The statue faces −z (the front of every house piece); x = 16 is its centre line. */
export function memorialStatue(): TplBlock[] {
  const cells = new Map<string, TplBlock>();
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const put = (x: number, y: number, z: number, k: BlockId) => { cells.set(key(x, y, z), { dx: x, dy: y, dz: z, k }); };
  const has = (x: number, y: number, z: number) => cells.has(key(x, y, z));
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k: BlockId) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, k);
  };
  /** Perimeter-only course: the tier above hides everything inside it. */
  const ring = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k: BlockId) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      if (x === x0 || x === x1 || z === z0 || z === z1) put(x, y, z, k);
    }
  };
  const blob = (c: P3, r: P3, k: BlockId, keep: (x: number, y: number, z: number) => boolean = () => true) => {
    for (let x = Math.floor(c[0] - r[0]); x <= Math.ceil(c[0] + r[0]); x++)
      for (let y = Math.floor(c[1] - r[1]); y <= Math.ceil(c[1] + r[1]); y++)
        for (let z = Math.floor(c[2] - r[2]); z <= Math.ceil(c[2] + r[2]); z++) {
          const d = ((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2;
          if (d <= 1 && keep(x, y, z)) put(x, y, z, k);
        }
  };
  /** A rounded limb from a to b. */
  const limb = (a: P3, b: P3, r: number, k: BlockId) => {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 2);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      blob([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], [r, r, r], k);
    }
  };
  /** Recolours the frontmost existing block of a column, so details sit on the surface. */
  const front = (x: number, y: number, k: BlockId, from = 0) => {
    for (let z = from; z < 40; z++) if (has(x, y, z)) { put(x, y, z, k); return; }
  };
  const outer = (y: number, z: number, k: BlockId, dir: 1 | -1) => {
    for (let x = dir === 1 ? 0 : 39; x >= 0 && x < 40; x += dir) if (has(x, y, z)) { put(x, y, z, k); return; }
  };

  // ---- Plinth: three stepped courses, a framed gold plaque, two lanterns ----
  box(0, 32, 0, 0, 0, 28, "cobble");
  ring(1, 31, 1, 2, 1, 27, "stone");
  ring(2, 30, 1, 2, 2, 26, "stone");                   // second row carries the course above
  ring(2, 30, 3, 4, 2, 26, "stone");
  box(2, 30, 5, 5, 2, 26, "stone");
  ring(2, 30, 5, 5, 2, 26, "cobble");
  box(8, 24, 3, 4, 2, 2, "gold");
  for (const x of [1, 31]) { put(x, 3, 1, "cobble"); put(x, 4, 1, "cobble"); put(x, 5, 1, "glow"); put(x, 6, 1, "glow"); put(x, 7, 1, "cobble"); }

  // ---- The officer ----
  for (const x0 of [11, 18]) {
    box(x0, x0 + 3, 6, 8, 13, 19, "cobble");           // boots
    box(x0, x0 + 3, 9, 27, 15, 19, "cobble");          // trousers
  }
  box(10, 22, 26, 30, 14, 20, "cobble");               // tunic skirt
  box(11, 21, 31, 34, 14, 20, "cobble");               // waist
  box(10, 22, 35, 42, 14, 20, "cobble");               // chest
  box(9, 23, 43, 44, 14, 20, "cobble");                // shoulders
  box(10, 22, 30, 30, 14, 14, "dirt"); put(16, 30, 14, "gold"); // belt and buckle
  box(15, 17, 45, 46, 16, 18, "sand");                 // neck

  const head: P3 = [16, 51, 17];
  blob(head, [4.3, 4.6, 4.3], "sand");
  blob(head, [5.1, 5.2, 5.1], "dirt", (x, y, z) => !has(x, y, z) && y >= 47 && (z >= 18 || (Math.abs(x - 16) >= 4 && z >= 16)));
  blob([16, 49, 21], [2, 2, 1.6], "dirt");             // hair gathered at the nape
  limb([18, 48, 21], [21, 45, 18], 1.1, "dirt");       // the braid, over her shoulder…
  limb([21, 45, 15], [21, 38, 13], 1.1, "dirt");       // …and down the front
  box(20, 21, 45, 45, 15, 18, "dirt");

  // Face.
  for (const x of [14, 18]) { front(x, 52, "dirt", 12); front(x, 53, "dirt", 12); }
  put(16, 50, 12, "sand");                             // nose
  for (const x of [15, 16]) front(x, 48, "brick", 12);

  // Beret: a dark band, the soft crown pulled to one side, the badge at the front.
  blob([16, 55, 17], [5.2, 0.6, 5.2], "cobble");
  blob([15, 56, 17.5], [7.2, 3.4, 6.4], "glass", (_x, y) => y >= 56);
  for (const x of [18, 19]) for (const y of [56, 57]) front(x, y, "gold", 10);

  // Tunic details: shirt collar and tie, lapel pin, chest badge, buttons, epaulettes.
  for (const [y, half] of [[44, 2], [43, 2], [42, 1], [41, 1], [40, 0]] as const) box(16 - half, 16 + half, y, y, 14, 14, "glass");
  box(16, 16, 40, 44, 14, 14, "cobble");
  put(19, 42, 14, "gold");
  box(11, 13, 37, 39, 14, 14, "gold"); put(12, 38, 14, "brick");
  put(16, 37, 14, "gold"); put(16, 34, 14, "gold");
  for (const x0 of [9, 20]) { ring(x0, x0 + 3, 45, 45, 15, 19, "brick"); box(x0 + 1, x0 + 2, 45, 45, 16, 18, "cobble"); }

  // Arms come down from the shoulders and close in front of the children; hands rest on them.
  limb([7.5, 42, 17], [6.5, 31, 14], 1.7, "cobble");
  limb([6.5, 31, 14], [9.5, 20, 9], 1.5, "cobble");
  blob([10, 19, 8.5], [1.6, 1.6, 1.6], "sand");
  limb([24.5, 42, 17], [25.5, 28, 14], 1.7, "cobble");
  limb([25.5, 28, 14], [22.5, 17, 9], 1.5, "cobble");
  blob([22, 16, 8.5], [1.6, 1.6, 1.6], "sand");
  for (let y = 36; y <= 42; y++) for (const x of [24, 25]) front(x, y, "brick", 10);       // red cord
  for (let y = 36; y <= 40; y++) for (let z = 15; z <= 17; z++) outer(y, z, "brick", 1);   // shoulder patch
  outer(38, 16, "gold", 1);

  // ---- Her two sons, standing against her inside her arms ----
  const son = (cx: number, legTop: number, bodyTop: number, shirt: BlockId) => {
    for (const x0 of [cx - 3, cx + 1]) { box(x0, x0 + 1, 6, 7, 9, 13, "cobble"); box(x0, x0 + 1, 8, legTop, 10, 13, "stone"); }
    box(cx - 3, cx + 2, legTop + 1, bodyTop, 10, 13, shirt);
    for (const x of [cx - 4, cx + 3]) { box(x, x, bodyTop - 4, bodyTop, 11, 12, shirt); box(x, x, bodyTop - 6, bodyTop - 5, 11, 12, "sand"); }
    const hy = bodyTop + 1;
    box(cx - 3, cx + 2, hy, hy + 5, 9, 13, "sand");
    for (const x of [cx - 3, cx + 2]) for (const y of [hy, hy + 5]) for (const z of [9, 13]) cells.delete(key(x, y, z));
    box(cx - 3, cx + 2, hy + 4, hy + 6, 10, 14, "dirt");                                    // hair
    box(cx - 3, cx + 2, hy + 1, hy + 3, 14, 14, "dirt");
    box(cx - 2, cx + 1, hy + 5, hy + 5, 9, 9, "dirt");
    put(cx - 2, hy + 3, 9, "dirt"); put(cx + 1, hy + 3, 9, "dirt");                         // eyes
  };
  son(12, 14, 21, "planks");
  son(20, 12, 18, "glass");

  return [...cells.values()];
}
