/** Original BRC-420 wire format. Observed payloads are not canonical licenses. */
export const BRC420_ID = /^[0-9a-f]{64}i\d+$/;
export const BRC420_DOCS = "https://docs.merlinchain.io/brc-420/brc-420-royalty-standard/2.1-deploy-license-and-mint-copies";
export type Brc420Deploy = { p: "brc-420"; op: "deploy"; id: string; name: string; max: string; price: string };
export type Brc420Observation = {
  inscription_id: string; source_id: string; name: string; max_supply: number;
  price_sats: number; price_btc: string; source_mime: string; block_height: number; created_at: string;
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
/** No browser claim, catalogue row or current-holder snapshot can unlock a paid mint. */
export function mintAvailability(): { enabled: false; reason: string } {
  return { enabled: false, reason: "Paid minting is locked: the first valid deployment, original royalty receiver, and remaining supply need a complete canonical index." };
}