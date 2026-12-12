import { BRC420_ID, parseBrc420Deploy, type Brc420Observation, btcDecimalToSats } from "./brc420";
import { ordContent, ordInscription } from "./ord-fallback.server";

async function boundedBody(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Inscription content unavailable.");
  const parts: Uint8Array[] = []; let length = 0;
  try {
    while (true) {
      const next = await reader.read(); if (next.done) break;
      length += next.value.length;
      if (length > 8192) throw new Error("Deployment payload exceeds 8 KB.");
      parts.push(next.value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.length; }
  return new TextDecoder().decode(bytes);
}

export async function inspectDeployment(id: string): Promise<Brc420Observation> {
  if (!BRC420_ID.test(id)) throw new Error("Enter a complete deployment inscription ID.");
  const body = await ordContent(id);
  if (!body) throw new Error("Deployment content unavailable. Retry when the Ordinals index responds.");
  const deploy = parseBrc420Deploy(JSON.parse(await boundedBody(body)));
  const txid = id.split("i")[0];
  const response = await fetch(`https://mempool.space/api/tx/${txid}/status`, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("Bitcoin confirmation status unavailable.");
  const status = await response.json() as { confirmed?: boolean; block_height?: number };
  if (!status.confirmed || !Number.isInteger(status.block_height)) throw new Error("Deployment must be confirmed on Bitcoin before joining the catalogue.");
  const source = await ordContent(deploy.id);
  if (!source) throw new Error("Source inscription unavailable; no source type can be proven.");
  const sourceMime = source.headers.get("content-type");
  await source.body?.cancel().catch(() => {});
  if (!sourceMime) throw new Error("Source inscription MIME type unavailable.");
  return { inscription_id: id, source_id: deploy.id, name: deploy.name, max_supply: Number(deploy.max),
    price_sats: btcDecimalToSats(deploy.price), price_btc: deploy.price, source_mime: sourceMime,
    block_height: status.block_height ?? 0, created_at: new Date().toISOString() };
}

export async function inspectSource(id: string) {
  const [info, content] = await Promise.all([ordInscription(id), ordContent(id)]);
  const mime = content?.headers.get("content-type") ?? null;
  await content?.body?.cancel().catch(() => {});
  if (!info || !mime) throw new Error("Source ownership or content type unavailable. Retry without paying.");
  return { id, address: info.address, mime, satpoint: info.satpoint };
}