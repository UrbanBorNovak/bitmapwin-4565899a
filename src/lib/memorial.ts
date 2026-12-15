/**
 * IN MEMORIAM — Milica Tešić (1987–2026).
 *
 * Her portrait is one inscription. Everything here separates what Bitcoin
 * proves (the transaction, its confirmation, the image bytes) from what is
 * reported about her life, and the portrait is never drawn before the
 * transaction is confirmed: until then no public server holds the bytes.
 */

import { WORLD_CELL } from "./player-state";
import { PLAZA } from "./world-landmarks";

const TXID = "0ea7823e2b7a00f319bfe7ac2327e2186855bd0d720923bcfb5957f3ef16cfbf";

export const MEMORIAL = {
  name: "MILICA TEŠIĆ",
  years: "1987 – 2026",
  txid: TXID,
  inscription: `${TXID}i0`,
  contentType: "image/webp",
  bytes: 50_450,
  /** Pixel size of the inscribed image, so the frame keeps its proportions. */
  width: 946,
  height: 1280,
  /** The tribute widely shared after her death, and its translation. */
  tributeSr: "Njeno telo im je dva puta dalo život.",
  tributeEn: "Her body gave them life twice.",
  /**
   * The BITMAP her statue stands on: the first block mined after 03:00 Belgrade
   * time on 12 December 2026 (header time 03:04:30). The hour is as reported by
   * the press ("around 3"); the block time is chain fact, the link between them
   * is our choice.
   */
  block: 979_741,
  blockTime: 1_797_041_070,
  /** Offset from the genesis plaza, in BITMAPS — a quiet spot west of the centre. */
  cell: [-5, -4] as [number, number],
  /** Collision radius, in BITMAPS. */
  radius: 0.45,
} as const;

export type MemorialStatus =
  | { state: "unknown" }
  | { state: "pending" }
  | { state: "confirmed"; blockHeight: number; minedAt: number | null };

/** Read a mempool.space `/tx/<id>/status` body; anything unreadable is "unknown". */
export function readMemorialStatus(body: unknown): MemorialStatus {
  if (!body || typeof body !== "object") return { state: "unknown" };
  const record = body as Record<string, unknown>;
  if (record["confirmed"] === false) return { state: "pending" };
  const height = record["block_height"];
  if (record["confirmed"] !== true || typeof height !== "number" || !Number.isInteger(height) || height <= 0) {
    return { state: "unknown" };
  }
  const time = record["block_time"];
  return { state: "confirmed", blockHeight: height, minedAt: typeof time === "number" ? time : null };
}

/** Live confirmation state of the memorial transaction. Never throws. */
export async function fetchMemorialStatus(): Promise<MemorialStatus> {
  try {
    const res = await fetch(`https://mempool.space/api/tx/${MEMORIAL.txid}/status`);
    if (!res.ok) return { state: "unknown" };
    return readMemorialStatus(await res.json());
  } catch {
    return { state: "unknown" };
  }
}

/** The portrait is shown only once the inscription is confirmed on Bitcoin. */
export function memorialPortraitUrl(status: MemorialStatus): string | null {
  return status.state === "confirmed" ? `/api/public/inscription/${MEMORIAL.inscription}` : null;
}

/** Where the memorial stands, in world units. */
export function memorialSpot() {
  return {
    x: PLAZA.x + MEMORIAL.cell[0] * WORLD_CELL,
    z: PLAZA.z + MEMORIAL.cell[1] * WORLD_CELL,
  };
}

/** Turn that makes the portrait face the genesis plaza. */
export const MEMORIAL_YAW = Math.atan2(-MEMORIAL.cell[0], -MEMORIAL.cell[1]);
