import { addressToScriptPubKey } from "@/lib/psbt-builder";
import {
  buildPaymentPsbt, byteArrayToHex, extractRawTxHex, finalizeSignedPsbt,
  inputSignatureReport, psbtOutputs, type FundingUtxo,
} from "@/lib/psbt-buyer";
import { mintAvailability, type Brc420Deployment } from "./brc420";
import { syncBrc420Deployment } from "./brc420.server";

const HOSTS = ["https://mempool.space/api", "https://blockstream.info/api", "https://mempool.emzy.de/api"];
const UA = "bitmapwin-brc420/1.0";
type Utxo = { txid: string; vout: number; value: number; status?: { confirmed?: boolean } };

async function esplora<T>(path: string): Promise<T | null> {
  for (const host of HOSTS) {
    try {
      const r = await fetch(`${host}${path}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(10_000) });
      if (r.ok) return await r.json() as T;
    } catch { /* next mirror */ }
  }
  return null;
}

async function carriesInscription(outpoint: string): Promise<boolean | null> {
  for (const base of ["https://ordinals.com", "https://turbo.ordinalswallet.com"]) {
    try {
      const r = await fetch(`${base}/output/${outpoint}`, { headers: { accept: "application/json", "user-agent": UA }, signal: AbortSignal.timeout(7000) });
      if (!r.ok) continue;
      const j = await r.json() as { inscriptions?: string[] | null };
      return (j.inscriptions ?? []).length > 0;
    } catch { /* try the other ord index */ }
  }
  return null;
}

async function verifiedMintable(deploymentId: string): Promise<Brc420Deployment> {
  const row = await syncBrc420Deployment(deploymentId);
  const gate = mintAvailability(row);
  if (!gate.enabled) throw new Error(gate.reason);
  return row;
}

export async function buildBrc420Commit(input: {
  deploymentId: string; commitAddress: string; commitAmount: number; payerAddress: string;
  tapInternalKeyHex?: string | undefined; paymentPublicKeyHex?: string | string[] | undefined;
}) {
  if (!Number.isSafeInteger(input.commitAmount) || input.commitAmount < 330 || input.commitAmount > 100_000_000) throw new Error("Invalid commit output amount");
  const deployment = await verifiedMintable(input.deploymentId);
  if (!deployment.royalty_receiver) throw new Error("Royalty receiver unavailable");
  const commitScript = byteArrayToHex(addressToScriptPubKey(input.commitAddress));
  const royaltyScript = byteArrayToHex(addressToScriptPubKey(deployment.royalty_receiver));
  const payerScript = byteArrayToHex(addressToScriptPubKey(input.payerAddress));
  const utxos = await esplora<Utxo[]>(`/address/${input.payerAddress}/utxo`);
  if (!utxos) throw new Error("Could not read your confirmed wallet funds");
  const candidates = utxos.filter((u) => u.status?.confirmed === true && u.value > 546).sort((a, b) => b.value - a.value).slice(0, 12);
  const funding: FundingUtxo[] = [];
  for (const u of candidates) {
    const inscribed = await carriesInscription(`${u.txid}:${u.vout}`);
    if (inscribed === null) throw new Error("Inscription safety check unavailable; no funds were signed or moved");
    if (!inscribed) funding.push({ txid: u.txid, vout: u.vout, valueSats: u.value, scriptPubKeyHex: payerScript });
  }
  if (!funding.length) throw new Error("No confirmed plain-satoshi UTXOs are available");
  const fees = await esplora<{ halfHourFee?: number; fastestFee?: number }>("/v1/fees/recommended");
  const feeRate = Math.max(1, Number(fees?.halfHourFee ?? fees?.fastestFee ?? 2));
  const built = buildPaymentPsbt({
    funding, payerScriptHex: payerScript, feeRate,
    outputs: [
      { scriptHex: commitScript, valueSats: input.commitAmount },
      { scriptHex: royaltyScript, valueSats: deployment.price_sats },
    ],
    tapInternalKeyHex: input.tapInternalKeyHex,
    paymentPublicKeyHex: input.paymentPublicKeyHex,
  });
  return {
    psbtBase64: built.psbtBase64, signIndices: built.signIndices,
    commitAmount: input.commitAmount, royaltySats: deployment.price_sats,
    royaltyReceiver: deployment.royalty_receiver, feeSats: built.feeSats,
    feeRate, changeSats: built.changeSats, indexedTip: deployment.indexed_tip,
  };
}

export async function submitBrc420Commit(input: { deploymentId: string; commitAddress: string; commitAmount: number; psbtBase64: string }) {
  const deployment = await verifiedMintable(input.deploymentId);
  if (!deployment.royalty_receiver) throw new Error("Royalty receiver unavailable");
  const finalized = finalizeSignedPsbt(input.psbtBase64.replace(/\s+/g, ""));
  if (inputSignatureReport(finalized).some((r) => !r.isFinal)) throw new Error("Your wallet did not sign every funding input");
  const outs = psbtOutputs(finalized);
  const commitScript = byteArrayToHex(addressToScriptPubKey(input.commitAddress));
  const royaltyScript = byteArrayToHex(addressToScriptPubKey(deployment.royalty_receiver));
  if (outs[0]?.scriptHex !== commitScript || outs[0].valueSats !== input.commitAmount) throw new Error("Refusing to broadcast: commit funding was altered");
  if (outs[1]?.scriptHex !== royaltyScript || outs[1].valueSats !== deployment.price_sats) throw new Error("Refusing to broadcast: creator royalty was altered");
  const rawHex = extractRawTxHex(finalized);
  if (!rawHex) throw new Error("The signed commit could not be assembled");
  // BRC-420 commits use public Esplora broadcasts only. No private or MARA relay is used.
  const { broadcastRawTransaction } = await import("@/lib/purchase.server");
  const result = await broadcastRawTransaction(rawHex);
  if ("error" in result) throw new Error(`Broadcast rejected: ${result.error}`);
  return { txid: result.txid };
}
