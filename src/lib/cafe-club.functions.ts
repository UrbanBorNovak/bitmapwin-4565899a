import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { utcDay } from "@/lib/cafe-club";

/** The signed-in guest's stamp count and whether today is already stamped. */
export const cafeCardFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, count, error } = await supabaseAdmin.from("cafe_club_stamps")
      .select("stamp_day", { count: "exact" }).eq("user_id", context.userId).order("stamp_day", { ascending: false }).limit(1);
    if (error) return { ok: false as const, stamps: 0, stampedToday: false };
    return { ok: true as const, stamps: count ?? 0, stampedToday: data?.[0]?.stamp_day === utcDay(new Date()) };
  });

/** Records one stamp per UTC day when the venue's code for today matches. */
export const claimCafeStampFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ code: z.string().trim().min(4).max(12) }).parse(d))
  .handler(async ({ data, context }) => {
    const secret = process.env["CAFE_CLUB_CODE_SECRET"];
    if (!secret) return { ok: false as const, reason: "CHECK-IN IS NOT SET UP YET" };
    const { codeMatches } = await import("@/lib/cafe-club.server");
    const day = utcDay(new Date());
    if (!codeMatches(data.code, day, secret)) return { ok: false as const, reason: "THAT CODE ISN'T TODAY'S. ASK THE BAR." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("cafe_club_stamps").insert({ user_id: context.userId, stamp_day: day });
    if (error?.code === "23505") return { ok: false as const, reason: "ALREADY STAMPED TODAY" };
    if (error) return { ok: false as const, reason: "COULD NOT SAVE THE STAMP" };
    return { ok: true as const, reason: "STAMPED" };
  });

/** Today's venue code, for admins only (shown behind the bar). */
export const cafeStaffCodeFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: isAdmin } = await supabaseAdmin.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const secret = process.env["CAFE_CLUB_CODE_SECRET"];
    if (!isAdmin || !secret) return { ok: false as const, code: null, day: null };
    const { dailyCode } = await import("@/lib/cafe-club.server");
    const day = utcDay(new Date());
    return { ok: true as const, code: dailyCode(day, secret), day };
  });
