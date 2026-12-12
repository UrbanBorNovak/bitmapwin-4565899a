import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { BRC420_ID, type Brc420Observation } from "./brc420";
const idInput = (data: { id: string }) => {
  if (!data || typeof data.id !== "string" || !BRC420_ID.test(data.id)) throw new Error("Enter a complete inscription ID.");
  return { id: data.id };
};

export const listBrc420Fn = createServerFn({ method: "GET" })
  .inputValidator((data: { page: number }) => ({ page: Math.min(10000, Math.max(0, Math.floor(Number(data?.page) || 0))) }))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const key = process.env['SUPABASE_PUBLISHABLE_KEY']; const url = process.env['SUPABASE_URL'];
    if (!key || !url) return { rows: [] as Brc420Observation[], more: false, unavailable: true };
    const db = createClient(url, key, { auth: { persistSession: false }, global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key); return fetch(input, { ...init, headers });
    } } });
    const result = await db.from("brc420_deployments").select("inscription_id,source_id,name,max_supply,price_sats,price_btc,source_mime,block_height,created_at")
      .order("created_at", { ascending: false }).order("inscription_id").range(data.page * 12, data.page * 12 + 12);
    return { rows: (result.data ?? []).slice(0, 12) as Brc420Observation[], more: (result.data?.length ?? 0) > 12, unavailable: !!result.error };
  });

export const inspectBrc420Fn = createServerFn({ method: "POST" }).inputValidator(idInput).handler(async ({ data }) => {
  try { const { inspectDeployment } = await import("./brc420.server"); return { ok: true as const, observation: await inspectDeployment(data.id) }; }
  catch (e) { return { ok: false as const, reason: e instanceof Error ? e.message : "Deployment unavailable." }; }
});
export const inspectBrc420SourceFn = createServerFn({ method: "POST" }).inputValidator(idInput).handler(async ({ data }) => {
  try { const { inspectSource } = await import("./brc420.server"); return { ok: true as const, source: await inspectSource(data.id) }; }
  catch (e) { return { ok: false as const, reason: e instanceof Error ? e.message : "Source unavailable." }; }
});
/** A catalogue observation is writeable only after server-side content and confirmation checks. */
export const registerBrc420Fn = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(idInput)
  .handler(async ({ data }) => {
    try {
      const { inspectDeployment } = await import("./brc420.server");
      const observation = await inspectDeployment(data.id);
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const result = await supabaseAdmin.from("brc420_deployments").upsert(observation, { onConflict: "inscription_id", ignoreDuplicates: true });
      if (result.error) return { ok: false as const, reason: "Could not save the catalogue entry. Retry." };
      return { ok: true as const, observation };
    } catch (e) { return { ok: false as const, reason: e instanceof Error ? e.message : "Deployment unavailable." }; }
  });