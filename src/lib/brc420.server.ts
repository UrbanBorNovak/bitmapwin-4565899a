import { hex } from "@scure/base";
import { parseWitness } from "micro-ordinals";
import { BRC420_ID, mintAvailability, parseBrc420Deploy, type Brc420Deployment, type Brc420MintProof, type Brc420Observation, btcDecimalToSats } from "./brc420";
import { ordContent, ordInscription } from "./ord-fallback.server";

const INDEX = "https://api.0rdinals.com/api";
const ESPLORA = ["https://mempool.space/api", "https://blockstream.info/api", "https://mempool.emzy.de/api"];
const AUTO_AUDIT_MAX = 12;
const AUDIT_PAGE_SIZE = 12;

type ChainTx = {
  txid: string;
  vin: { txid: string; vout: number; witness?: string[] }[];
  vout: { value: number; scriptpubkey_address?: string }[];
  status?: { confirmed?: boolean; block_height?: number };
};
type IndexSummary = {
  id: string; source_id: string; name: string; max: number; price: number;
  block_height: number; deployer_address: string; total_mints?: number; current_mint_count?: number;
};
type IndexMint = { id: string; deploy_id: string; block_height: number; inscription_index: number };
type Evidence = {
  observation: Brc420Observation; royaltyReceiver: string; indexedTip: number;
  totalMints: number; mints?: IndexMint[];
};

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

async function jsonAt<T>(url: string, ms = 10_000): Promise<T> {
  const response = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(ms) });
  if (!response.ok) throw new Error(`Verification service returned HTTP ${response.status}.`);
  return await response.json() as T;
}
async function esplora<T>(path: string): Promise<T> {
  for (const host of ESPLORA) {
    try { return await jsonAt<T>(`${host}${path}`); } catch { /* next mirror */ }
  }
  throw new Error("Bitcoin transaction data unavailable.");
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

function revealInscriptions(tx: ChainTx) {
  const found: { input: number; tags: { contentType?: string; pointer?: bigint }; body: Uint8Array }[] = [];
  tx.vin.forEach((vin, input) => {
    if (!vin.witness) return;
    try {
      const parsed = parseWitness(vin.witness.map((w) => hex.decode(w))) ?? [];
      for (const inscription of parsed) found.push({ input, tags: inscription.tags, body: inscription.body });
    } catch { /* a malformed or unsupported witness cannot prove a mint */ }
  });
  return found;
}

/** Verifies the exact reveal envelope and pays royalty in its actual commit, never the reveal. */
export function verifyMintTransactions(input: {
  mintId: string; sourceId: string; sourceMime: string; royaltyReceiver: string; priceSats: number;
  reveal: ChainTx; commits: Record<string, ChainTx>;
}): { commitTxid: string; royaltyPaid: number } {
  const expectedIndex = Number(input.mintId.slice(65));
  const inscriptions = revealInscriptions(input.reveal);
  const target = inscriptions[expectedIndex];
  if (!target) throw new Error("Mint reveal envelope or inscription index does not match.");
  if (target.tags.contentType !== input.sourceMime || new TextDecoder().decode(target.body) !== `/content/${input.sourceId}`) {
    throw new Error("Mint body or MIME type does not match the deployed source.");
  }
  const commitTxid = input.reveal.vin[target.input]?.txid;
  if (!commitTxid) throw new Error("Mint commit input unavailable.");
  const commit = input.commits[commitTxid];
  if (!commit) throw new Error("Mint commit transaction unavailable.");
  const royaltyPaid = commit.vout.filter((o) => o.scriptpubkey_address === input.royaltyReceiver).reduce((sum, o) => sum + o.value, 0);
  if (royaltyPaid < input.priceSats) throw new Error("Mint commit does not pay the full creator royalty.");
  return { commitTxid, royaltyPaid };
}

async function verifyMint(summary: IndexMint, evidence: Evidence, generation: number): Promise<Brc420MintProof> {
  if (!BRC420_ID.test(summary.id) || summary.deploy_id !== evidence.observation.inscription_id) throw new Error("Index mint identity mismatch.");
  const reveal = await esplora<ChainTx>(`/tx/${summary.id.slice(0, 64)}`);
  const candidates = [...new Set(reveal.vin.map((v) => v.txid))];
  const commits: Record<string, ChainTx> = {};
  for (const txid of candidates) commits[txid] = await esplora<ChainTx>(`/tx/${txid}`);
  const checked = verifyMintTransactions({
    mintId: summary.id, sourceId: evidence.observation.source_id, sourceMime: evidence.observation.source_mime,
    royaltyReceiver: evidence.royaltyReceiver, priceSats: evidence.observation.price_sats, reveal, commits,
  });
  return {
    deployment_id: summary.deploy_id, audit_generation: generation, inscription_id: summary.id,
    block_height: summary.block_height, inscription_index: summary.inscription_index,
    commit_txid: checked.commitTxid, commit_royalty_sats: checked.royaltyPaid,
  };
}

async function mintPage(id: string, page: number, limit = AUDIT_PAGE_SIZE): Promise<IndexMint[]> {
  const rows = await jsonAt<IndexMint[]>(`${INDEX}/deploy/${id}/mints?page=${page}&limit=${limit}`);
  if (!Array.isArray(rows)) throw new Error("Canonical mint history unavailable.");
  return rows;
}

async function deploymentEvidence(id: string): Promise<Evidence> {
  const [observation, status, summary, tipRaw] = await Promise.all([
    inspectDeployment(id),
    jsonAt<{ latest_processed_block: number; pending_blocks: number }>(`${INDEX}/status`),
    jsonAt<IndexSummary>(`${INDEX}/deploy/${id}/summary`),
    jsonAt<number>(`https://mempool.space/api/blocks/tip/height`),
  ]);
  const indexedTip = Number(tipRaw);
  if (status.pending_blocks !== 0 || status.latest_processed_block !== indexedTip) throw new Error("Canonical index is not complete at the current Bitcoin tip.");
  const totalMints = Number(summary.total_mints ?? summary.current_mint_count);
  if (summary.id !== id || summary.source_id !== observation.source_id || summary.name !== observation.name || summary.max !== observation.max_supply || summary.block_height !== observation.block_height || btcDecimalToSats(Number(summary.price).toFixed(8)) !== observation.price_sats || !Number.isSafeInteger(totalMints) || totalMints < 0 || totalMints > observation.max_supply) {
    throw new Error("Canonical deployment summary does not match the confirmed inscription.");
  }
  if (!id.endsWith("i0")) throw new Error("Historical ownership proof currently requires deployment inscription i0.");
  const reveal = await esplora<ChainTx>(`/tx/${id.slice(0, 64)}`);
  const royaltyReceiver = reveal.vout[0]?.scriptpubkey_address;
  const envelopes = revealInscriptions(reveal);
  if (reveal.vin.length !== 1 || envelopes.length !== 1 || envelopes[0]?.input !== 0 || envelopes[0].tags.pointer !== undefined || !royaltyReceiver || summary.deployer_address !== royaltyReceiver || reveal.status?.confirmed !== true || reveal.status.block_height !== observation.block_height) {
    throw new Error("Deployment reveal does not provide the required single-input ownership proof.");
  }
  const deployed = parseBrc420Deploy(JSON.parse(new TextDecoder().decode(envelopes[0].body)));
  if (deployed.id !== observation.source_id || deployed.name !== observation.name || deployed.max !== String(observation.max_supply) || btcDecimalToSats(deployed.price) !== observation.price_sats) throw new Error("Deployment witness does not match its indexed content.");

  // An unmoved source is still at its reveal outpoint. Its current address therefore
  // proves ownership at every later block, including deployment; moved sources fail closed.
  const source = await ordInscription(observation.source_id);
  const [sourceTxid, sourceVoutRaw] = source?.satpoint.split(":") ?? [];
  if (!source || sourceTxid !== observation.source_id.slice(0, 64) || source.address !== royaltyReceiver || !sourceVoutRaw) {
    throw new Error("Source ownership at deployment is not proven; only an unmoved source held by the deployer is accepted.");
  }
  const [sourceReveal, sourceSpend] = await Promise.all([
    esplora<ChainTx>(`/tx/${sourceTxid}`),
    esplora<{ spent?: boolean }>(`/tx/${sourceTxid}/outspend/${sourceVoutRaw}`),
  ]);
  if (sourceSpend.spent !== false || sourceReveal.vout[Number(sourceVoutRaw)]?.scriptpubkey_address !== royaltyReceiver) throw new Error("Source reveal output does not prove deployer ownership.");
  return {
    observation, royaltyReceiver, indexedTip, totalMints,
    ...(totalMints > 0 && totalMints <= AUTO_AUDIT_MAX ? { mints: await mintPage(id, 1, AUTO_AUDIT_MAX) } : {}),
  };
}

function verifiedRow(evidence: Evidence, generation: number, supply: number): Partial<Brc420Deployment> {
  return {
    verification_status: "verified", verification_reason: `First valid deployment and unmoved source ownership verified at Bitcoin block ${evidence.indexedTip.toLocaleString("en-US")}; all ${supply.toLocaleString("en-US")} mints audited.`,
    royalty_receiver: evidence.royaltyReceiver, indexed_tip: evidence.indexedTip,
    audit_target: evidence.totalMints, audit_generation: generation, audit_next_page: 1,
    verified_supply: supply, verified_at: new Date().toISOString(),
    source_unmoved: true, precedence_verified: true, ownership_verified: true,
  };
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
async function storedDeployment(id: string): Promise<Brc420Deployment | null> {
  const db = await admin();
  const { data } = await db.from("brc420_deployments").select("*").eq("inscription_id", id).maybeSingle();
  return (data as Brc420Deployment | null) ?? null;
}

/** Revalidates coverage and proof before every payment; small/new launches are audited inline. */
export async function syncBrc420Deployment(id: string): Promise<Brc420Deployment> {
  const evidence = await deploymentEvidence(id);
  const db = await admin();
  const old = await storedDeployment(id);
  const base = { ...evidence.observation, royalty_receiver: evidence.royaltyReceiver, indexed_tip: evidence.indexedTip,
    source_unmoved: true, precedence_verified: true, ownership_verified: true, verified_at: new Date().toISOString() };
  if (evidence.totalMints <= AUTO_AUDIT_MAX) {
    const generation = evidence.totalMints === 0 ? (old?.audit_generation ?? 0) : (old?.audit_generation ?? 0) + 1;
    const summaries = evidence.mints ?? [];
    if (summaries.length !== evidence.totalMints || new Set(summaries.map((m) => m.id)).size !== evidence.totalMints) throw new Error("Canonical mint count is incomplete.");
    const proofs: Brc420MintProof[] = [];
    for (const summary of summaries) proofs.push(await verifyMint(summary, evidence, generation));
    if (proofs.length) {
      const inserted = await db.from("brc420_mints").upsert(proofs, { onConflict: "deployment_id,audit_generation,inscription_id" });
      if (inserted.error) throw new Error("Could not save verified mint evidence.");
    }
    const row = { ...base, ...verifiedRow(evidence, generation, evidence.totalMints) };
    const saved = await db.from("brc420_deployments").upsert(row, { onConflict: "inscription_id" }).select("*").single();
    if (saved.error) throw new Error("Could not save deployment verification.");
    return saved.data as Brc420Deployment;
  }
  if (old?.verification_status === "verified" && old.audit_target === evidence.totalMints && old.verified_supply === evidence.totalMints) {
    const count = await db.from("brc420_mints").select("inscription_id", { count: "exact", head: true }).eq("deployment_id", id).eq("audit_generation", old.audit_generation);
    if (count.count === evidence.totalMints) {
      const saved = await db.from("brc420_deployments").update({ ...verifiedRow(evidence, old.audit_generation, evidence.totalMints) }).eq("inscription_id", id).select("*").single();
      if (saved.error) throw new Error("Could not refresh deployment verification.");
      return saved.data as Brc420Deployment;
    }
  }
  const sameAudit = old?.audit_target === evidence.totalMints;
  const row = { ...base, verification_status: "audit_required" as const,
    verification_reason: `${evidence.totalMints.toLocaleString("en-US")} indexed mints require a complete commit-payment audit before paid minting.`,
    audit_target: evidence.totalMints, audit_generation: sameAudit ? old.audit_generation : (old?.audit_generation ?? 0) + 1,
    audit_next_page: sameAudit ? old.audit_next_page : 1, verified_supply: sameAudit ? old.verified_supply : 0 };
  const saved = await db.from("brc420_deployments").upsert(row, { onConflict: "inscription_id" }).select("*").single();
  if (saved.error) throw new Error("Could not save audit state.");
  return saved.data as Brc420Deployment;
}

/** Audits one deterministic page. Any supply change starts a new generation instead of mixing snapshots. */
export async function auditBrc420Deployment(id: string): Promise<Brc420Deployment> {
  const evidence = await deploymentEvidence(id);
  if (evidence.totalMints <= AUTO_AUDIT_MAX) return syncBrc420Deployment(id);
  const db = await admin(); const old = await storedDeployment(id);
  if (old?.verification_status === "verified" && old.audit_target === evidence.totalMints) return syncBrc420Deployment(id);
  const continuing = old?.audit_target === evidence.totalMints && old.verification_status === "audit_required";
  const generation = continuing ? old.audit_generation : (old?.audit_generation ?? 0) + 1;
  const page = continuing ? old.audit_next_page : 1;
  const summaries = await mintPage(id, page);
  if (!summaries.length) throw new Error("Audit page is empty before the declared supply was reached; restart after the index stabilizes.");
  const proofs: Brc420MintProof[] = [];
  for (const summary of summaries) proofs.push(await verifyMint(summary, evidence, generation));
  const inserted = await db.from("brc420_mints").upsert(proofs, { onConflict: "deployment_id,audit_generation,inscription_id" });
  if (inserted.error) throw new Error("Could not save this mint audit batch.");
  const count = await db.from("brc420_mints").select("inscription_id", { count: "exact", head: true }).eq("deployment_id", id).eq("audit_generation", generation);
  const verifiedSupply = count.count ?? 0;
  const complete = summaries.length < AUDIT_PAGE_SIZE && verifiedSupply === evidence.totalMints;
  if (summaries.length < AUDIT_PAGE_SIZE && !complete) throw new Error("Audit count does not match canonical supply; no minting was unlocked.");
  const base = { ...evidence.observation, royalty_receiver: evidence.royaltyReceiver, indexed_tip: evidence.indexedTip,
    source_unmoved: true, precedence_verified: true, ownership_verified: true, verified_at: new Date().toISOString(),
    audit_target: evidence.totalMints, audit_generation: generation, audit_next_page: page + 1, verified_supply: verifiedSupply };
  const row = complete ? { ...base, ...verifiedRow(evidence, generation, verifiedSupply) } : { ...base,
    verification_status: "audit_required" as const,
    verification_reason: `${verifiedSupply.toLocaleString("en-US")} of ${evidence.totalMints.toLocaleString("en-US")} mints audited. Paid minting remains locked.` };
  const saved = await db.from("brc420_deployments").upsert(row, { onConflict: "inscription_id" }).select("*").single();
  if (saved.error) throw new Error("Could not save audit progress.");
  return saved.data as Brc420Deployment;
}

export async function verifyBrc420Mint(id: string) {
  if (!BRC420_ID.test(id)) throw new Error("Enter a complete mint inscription ID.");
  const content = await ordContent(id);
  if (!content) throw new Error("Mint content unavailable.");
  const body = await boundedBody(content);
  const match = /^\/content\/([0-9a-f]{64}i\d+)$/.exec(body);
  if (!match?.[1]) throw new Error("This is not an original recursive BRC-420 mint payload.");
  const db = await admin();
  const found = await db.from("brc420_deployments").select("inscription_id").eq("source_id", match[1]).maybeSingle();
  if (!found.data) throw new Error("The source has no registered canonical deployment.");
  const deployment = await syncBrc420Deployment(found.data.inscription_id);
  if (deployment.verification_status !== "verified") throw new Error(deployment.verification_reason ?? "Deployment audit incomplete.");
  const proof = await db.from("brc420_mints").select("*").eq("deployment_id", deployment.inscription_id).eq("audit_generation", deployment.audit_generation).eq("inscription_id", id).maybeSingle();
  if (!proof.data) throw new Error("This recursive copy is not in the verified mint supply.");
  const asset = await inspectSource(id);
  return { deployment, proof: proof.data as Brc420MintProof, asset };
}

export function assertMintable(row: Brc420Deployment) {
  const gate = mintAvailability(row);
  if (!gate.enabled) throw new Error(gate.reason);
}
