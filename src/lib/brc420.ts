/** Original BRC-420 wire format. Observed payloads are not canonical licenses. */
export const BRC420_ID = /^[0-9a-f]{64}i\d+$/;
export const BRC420_DOCS = "https://docs.merlinchain.io/brc-420/brc-420-royalty-standard/2.1-deploy-license-and-mint-copies";
export const BRC420_INDEX = "https://api.0rdinals.com";
export type Brc420Deploy = { p: "brc-420"; op: "deploy"; id: string; name: string; max: string; price: string };
export type Brc420Observation = {
  inscription_id: string; source_id: string; name: string; max_supply: number;
  price_sats: number; price_btc: string; source_mime: string; block_height: number; created_at: string;
};
export type Brc420VerificationStatus = "observed" | "audit_required" | "verified" | "rejected" | "unavailable";
export type Brc420Deployment = Brc420Observation & {
  verification_status: Brc420VerificationStatus;
  verification_reason: string | null;
  royalty_receiver: string | null;
  indexed_tip: number | null;
  audit_target: number;
  audit_generation: number;
  audit_next_page: number;
  verified_supply: number;
  verified_at: string | null;
  source_unmoved: boolean;
  precedence_verified: boolean;
  ownership_verified: boolean;
};
export type Brc420MintProof = {
  deployment_id: string; audit_generation: number; inscription_id: string;
  block_height: number; inscription_index: number; commit_txid: string;
  commit_royalty_sats: number; verified_at?: string;
};
export function btcDecimalToSats(value: string): number {
  if (!/^(0|[1-9]\d*)(\.\d{1,8})?$/.test(value)) throw new Error("Use a BTC decimal with at most eight decimal places.");
  const [whole = "0", fraction = ""] = value.split(".");
  const sats = BigInt(whole) * 100_000_000n + BigInt(fraction.padEnd(8, "0"));
  if (sats > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Price is too large.");
  return Number(sats);
}
export function parseBrc420Deploy(value: unknown): Brc420Deploy {
  if (!value || typeof value !== "object") throw new Error("Expected a BRC-420 deployment object.");
  const d = value as Record<string, unknown>;
  if (d['p'] !== "brc-420" || d['op'] !== "deploy") throw new Error("Not a BRC-420 deploy payload.");
  if (typeof d['id'] !== "string" || !BRC420_ID.test(d['id'])) throw new Error("Enter a complete source inscription ID.");
  if (typeof d['name'] !== "string" || !d['name'].trim() || [...d['name']].length > 128) throw new Error("Name must contain 1–128 characters.");
  if (typeof d['max'] !== "string" || !/^[1-9]\d*$/.test(d['max']) || BigInt(d['max']) > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Supply must be a positive whole number.");
  if (typeof d['price'] !== "string" || btcDecimalToSats(d['price']) < 420) throw new Error("The original BRC-420 minimum royalty is 420 sats (0.00000420 BTC).");
  return { p: "brc-420", op: "deploy", id: d['id'], name: d['name'], max: d['max'], price: d['price'] };
}
export function brc420MintBody(sourceId: string): string {
  if (!BRC420_ID.test(sourceId)) throw new Error("Invalid source inscription ID.");
  return `/content/${sourceId}`;
}
export function remainingSupply(row: Pick<Brc420Deployment, "max_supply" | "verified_supply">): number {
  return Math.max(0, row.max_supply - row.verified_supply);
}
/** Only a fresh server verification can return a row that unlocks payment. */
export function mintAvailability(row?: Brc420Deployment): { enabled: boolean; reason: string } {
  if (!row) return { enabled: false, reason: "Inspect and verify a deployment before minting." };
  if (row.verification_status !== "verified" || !row.precedence_verified || !row.ownership_verified || !row.royalty_receiver || row.indexed_tip === null) {
    return { enabled: false, reason: row.verification_reason ?? "Deployment precedence, historical ownership and complete supply must be verified first." };
  }
  if (remainingSupply(row) <= 0) return { enabled: false, reason: "This verified collection is minted out." };
  return { enabled: true, reason: `Verified supply at Bitcoin block ${row.indexed_tip.toLocaleString("en-US")}. Competing mints can still race before confirmation.` };
}
