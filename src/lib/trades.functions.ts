import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const claimSchema = z.object({
  bitmapHeight: z.number().int().min(0),
  txid: z.string().regex(/^[0-9a-fA-F]{64}$/),
  inscriptionId: z.string().nullish(),
});

export const traceBitmapTradesFn = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) =>
    z
      .object({
        claims: z.array(claimSchema).min(1).max(40),
        maxHops: z.number().int().min(1).max(10).default(6),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { traceMany } = await import("@/lib/trades.server");
    const { isBitmapInscription } = await import("@/lib/bitmap-parent-scan.server");
    // Only claims proven on chain are traced: the inscription must be revealed in the
    // claimed transaction and its content must read exactly `<height>.bitmap`.
    const verified = (
      await Promise.all(
        data.claims.map(async (claim) => {
          const id = claim.inscriptionId?.trim().toLowerCase();
          if (!id || !id.startsWith(claim.txid.toLowerCase())) return null;
          const ok = await isBitmapInscription(id, claim.bitmapHeight).catch(() => false);
          return ok ? { bitmapHeight: claim.bitmapHeight, txid: claim.txid.toLowerCase(), inscriptionId: id } : null;
        }),
      )
    ).filter((c): c is { bitmapHeight: number; txid: string; inscriptionId: string } => c !== null);
    if (verified.length === 0) return { traces: [] as Awaited<ReturnType<typeof traceMany>>, stored: 0 };
    const traces = await traceMany(verified, data.maxHops);

    // Traced transfers are indexed on the server with the trusted client: the
    // trades table is read-only for browsers so nobody can fabricate history.
    const rows = traces.flatMap((trace) =>
      trace.trades.map((trade) => ({
        txid: trade.txid,
        bitmap_height: trade.bitmapHeight,
        inscription_id: trade.inscriptionId,
        seller_address: trade.sellerAddress,
        buyer_address: trade.buyerAddress,
        price_sats: trade.priceSats,
        block_height: trade.blockHeight,
        block_time: trade.blockTime,
        hop: trade.hop,
      })),
    );
    if (rows.length > 0) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.from("trades").upsert(rows, { onConflict: "txid", ignoreDuplicates: true });
      if (error) throw new Error("COULD NOT STORE TRACED TRANSFERS");
    }

    return { traces, stored: rows.length };
  });
