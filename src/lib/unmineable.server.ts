import { createHash, createHmac } from "node:crypto";

const BASE = "https://api.unmineable.dev";

export type MinerWorker = { id: string; name: string; online: boolean; lastSeen: number; hashrate: number; algorithm: string; region: string; agent: string };
export type MinerPayment = { id: string; timestamp: number; amount: string; coin: string; status: string; tx: string | null };
export type MinerStatus = { ok: boolean; error?: string; workers: MinerWorker[]; online: number; total: number; payments: MinerPayment[]; checkedAt: number };

async function signedGet(path: string, query = ""): Promise<unknown> {
  const key = process.env["UNMINEABLE_API_KEY"];
  const secret = process.env["UNMINEABLE_API_SECRET"];
  if (!key || !secret) throw new Error("unMineable credentials missing");
  const ts = Date.now().toString();
  const payload = ["GET", path, query, ts, createHash("sha256").update("").digest("hex")].join("\n");
  const sig = createHmac("sha256", secret).update(payload).digest("hex");
  const res = await fetch(`${BASE}${path}${query ? `?${query}` : ""}`, {
    headers: { "x-user-api-key": key, "x-user-api-timestamp": ts, "x-user-api-signature": sig, accept: "application/json" },
  });
  if (!res.ok) throw new Error(`unMineable ${path} [${res.status}]: ${await res.text()}`);
  return res.json();
}

const s = (v: unknown) => (v == null ? "" : String(v));

export async function loadMinerStatus(): Promise<MinerStatus> {
  const checkedAt = Date.now();
  try {
    const to = new Date(checkedAt);
    const from = new Date(checkedAt - 30 * 86400_000);
    const d = (x: Date) => x.toISOString().slice(0, 10);
    const [w, p] = await Promise.all([
      signedGet("/v1/workers", "sort=last_seen&dir=desc") as Promise<{ data?: { workers?: Record<string, unknown>[] } }>,
      (signedGet("/v1/payments", `date_from=${d(from)}&date_to=${d(to)}&tz=0`) as Promise<{ data?: { list?: Record<string, unknown>[] } }>).catch(() => ({ data: { list: [] } })),
    ]);
    // IP addresses are deliberately not returned to the browser.
    const workers: MinerWorker[] = (w.data?.workers ?? []).map((r) => ({
      id: s(r["uuid"]), name: s(r["name"]), online: r["online"] === true, lastSeen: Number(r["last"]) || 0,
      hashrate: Number(r["hashrate"]) || 0, algorithm: s(r["algorithm"]), region: s(r["region"]), agent: s(r["agent"]),
    }));
    const payments: MinerPayment[] = (p.data?.list ?? []).slice(0, 20).map((r) => ({
      id: s(r["uuid"] ?? r["id"]), timestamp: Number(r["timestamp"]) || 0, amount: s(r["amount"]),
      coin: s(r["coin"]), status: s(r["status"]), tx: r["tx"] ? s(r["tx"]) : null,
    }));
    return { ok: true, workers, online: workers.filter((x) => x.online).length, total: workers.length, payments, checkedAt };
  } catch (e) {
    console.error("unMineable status failed", e);
    return { ok: false, error: "Mining pool unreachable right now", workers: [], online: 0, total: 0, payments: [], checkedAt };
  }
}
