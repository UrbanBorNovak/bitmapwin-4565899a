import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { BRC420_ID, type Brc420Deployment } from "./brc420";

const idInput = (data: { id: string }) => {
  if (!data || typeof data.id !== "string" || !BRC420_ID.test(data.id)) throw new Error("Enter a complete inscription ID.");
  return { id: data.id };
};
const address = z.string().trim().min(20).max(100).regex(/^(bc1[a-z0-9]{8,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,39})$/);
const commitInput = z.object({
  deploymentId: z.string().regex(BRC420_ID), commitAddress: address,
  commitAmount: z.number().int().min(330).max(100_000_000), payerAddress: address,
  tapInternalKeyHex: z.string().regex(/^[0-9a-fA-F]{64}$/).optional(),
  paymentPublicKeyHex: z.union([z.string().regex(/^[0-9a-fA-F]{66}$|^[0-9a-fA-F]{130}$/), z.array(z.string().regex(/^[0-9a-fA-F]{66}$|^[0-9a-fA-F]{130}$/)).max(4)]).optional(),
});

export const listBrc420Fn = createServerFn({ method: "GET" })
  .inputValidator((data: { page: number }) => ({ page: Math.min(10000, Math.max(0, Math.floor(Number(data?.page) || 0))) }))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const key = process.env['SUPABASE_PUBLISHABLE_KEY']; const url = process.env['SUPABASE_URL'];
    if (!key || !url) return { rows: [] as Brc420Deployment[], more: false, unavailable: true };
    const db = createClient(url, key, { auth: { persistSession: false }, global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key); return fetch(input, { ...init, headers });
    } } });
    const result = await db.from("brc420_deployments").select("*").order("created_at", { ascending: false }).order("inscription_id").range(data.page * 12, data.page * 12 + 12);
    return { rows: (result.data ?? []).slice(0, 12) as Brc420Deployment[], more: (result.data?.length ?? 0) > 12, unavailable: !!result.error };
  });

export const inspectBrc420Fn = createServerFn({ method: "POST" }).inputValidator(idInput).handler(async ({ data }) => {
  try { const { inspectDeployment } = await import("./brc420.server"); return { ok: true as const, observation: await inspectDeployment(data.id) }; }
  catch (e) { return { ok: false as const, reason: e instanceof Error ? e.message : "Deployment unavailable." }; }
});
export const inspectBrc420SourceFn = createServerFn({ method: "POST" }).inputValidator(idInput).handler(async ({ data }) => {
  try { const { inspectSource } = await import("./brc420.server"); return { ok: true as const, source: await inspectSource(data.id) }; }
  catch (e) { return { ok: false as const, reason: e instanceof Error ? e.message : "Source unavailable." }; }
});

export const verifyBrc420Fn = createServerFn({ method: "POST" }).inputValidator(idInput).handler(async ({ data }) => {
  try { const { syncBrc420Deployment } = await import("./brc420.server"); return { ok: true as const, deployment: await syncBrc420Deployment(data.id) }; }
  catch (e) { return { ok: false as const, reason: e instanceof Error ? e.message : "Canonical verification unavailable." }; }
});

/** Registration and expensive historical audits require an authenticated account. */
export const registerBrc420Fn = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(idInput)
  .handler(async ({ data }) => {
    try { const { syncBrc420Deployment } = await import("./brc420.server"); return { ok: true as const, deployment: await syncBrc420Deployment(data.id) }; }
    catch (e) { return { ok: false as const, reason: e instanceof Error ? e.message : "Deployment unavailable." }; }
  });
export const auditBrc420Fn = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(idInput)
  .handler(async ({ data }) => {
    try { const { auditBrc420Deployment } = await import("./brc420.server"); return { ok: true as const, deployment: await auditBrc420Deployment(data.id) }; }
    catch (e) { return { ok: false as const, reason: e instanceof Error ? e.message : "Mint audit unavailable." }; }
  });

export const inspectBrc420MintFn = createServerFn({ method: "POST" }).inputValidator(idInput).handler(async ({ data }) => {
  try { const { verifyBrc420Mint } = await import("./brc420.server"); return { ok: true as const, ...(await verifyBrc420Mint(data.id)) }; }
  catch (e) { return { ok: false as const, reason: e instanceof Error ? e.message : "Verified mint unavailable." }; }
});

export const buildBrc420CommitFn = createServerFn({ method: "POST" }).inputValidator((d: unknown) => commitInput.parse(d)).handler(async ({ data }) => {
  const { buildBrc420Commit } = await import("./brc420-commit.server");
  return buildBrc420Commit(data);
});
export const submitBrc420CommitFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ deploymentId: z.string().regex(BRC420_ID), commitAddress: address, commitAmount: z.number().int().min(330).max(100_000_000), psbtBase64: z.string().min(40).max(400_000).regex(/^[A-Za-z0-9+/=\s]+$/) }).parse(d))
  .handler(async ({ data }) => {
    const { submitBrc420Commit } = await import("./brc420-commit.server");
    return submitBrc420Commit(data);
  });
