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

/** The statue faces −z (the front of every house piece). */
export function memorialStatue(): TplBlock[] {
  const cells = new Map<string, TplBlock>();
  const put = (x: number, y: number, z: number, k: BlockId) => { cells.set(`${x},${y},${z}`, { dx: x, dy: y, dz: z, k }); };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, k: BlockId) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, k);
  };

  // Plinth: two steps and a block, a gold plaque on the front, a candle at each front corner.
  box(0, 12, 0, 0, 0, 12, "cobble");
  box(1, 11, 1, 1, 1, 11, "stone");
  box(2, 10, 2, 3, 2, 10, "stone");
  box(4, 8, 2, 2, 2, 2, "gold");
  for (const x of [0, 12]) { put(x, 1, 0, "stone"); put(x, 2, 0, "glow"); }

  // The officer: boots and trousers, tunic, arms, head, hair and beret.
  for (const x0 of [4, 7]) box(x0, x0 + 1, 4, 9, 6, 7, "cobble");
  box(4, 8, 10, 15, 6, 7, "cobble");
  put(6, 16, 6, "sand"); put(6, 16, 7, "sand");
  box(5, 7, 17, 19, 5, 7, "sand");
  box(5, 7, 17, 19, 8, 8, "log");
  for (const x of [5, 7]) box(x, x, 19, 19, 6, 7, "log");
  box(4, 8, 20, 20, 5, 8, "glass");
  box(4, 7, 21, 21, 6, 7, "glass");
  put(7, 20, 5, "gold");

  // Arms come down from the shoulders, reach forward and close in front of the children.
  for (const x of [3, 9]) {
    box(x, x, 9, 15, 7, 7, "cobble");
    box(x, x, 8, 8, 4, 7, "cobble");
  }
  put(4, 8, 4, "sand"); put(8, 8, 4, "sand");

  // Uniform details from the portrait: badge, red cord and shoulder patch, the braid over one shoulder.
  put(5, 13, 6, "gold");
  put(3, 13, 7, "brick"); put(3, 12, 7, "gold");
  box(9, 9, 12, 14, 6, 6, "brick");
  box(8, 8, 16, 16, 6, 8, "log");
  box(8, 8, 13, 15, 5, 5, "log");

  // Her two sons, standing against her inside her arms.
  for (const x0 of [4, 7]) {
    box(x0, x0 + 1, 4, 5, 5, 5, "stone");
    box(x0, x0 + 1, 6, 8, 5, 5, "planks");
    box(x0, x0 + 1, 9, 10, 5, 5, "sand");
    box(x0, x0 + 1, 11, 11, 5, 5, "log");
  }

  return [...cells.values()];
}
