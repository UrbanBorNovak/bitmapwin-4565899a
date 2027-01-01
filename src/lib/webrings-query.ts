/** Shared read of every saved public BITMAP page, the only source of webring membership. */
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { RingPage } from "@/lib/webrings";

async function fetchPages(): Promise<RingPage[]> {
  const out: RingPage[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("parcel_pages")
      .select("bitmap_height, build_kind, title")
      .order("bitmap_height")
      .range(from, from + 999);
    if (error) throw error;
    for (const r of data ?? []) out.push({ height: Number(r.bitmap_height), kind: String(r.build_kind), title: r.title });
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

export const webringPagesQuery = () => queryOptions({ queryKey: ["webrings"], queryFn: fetchPages, staleTime: 60_000 });
