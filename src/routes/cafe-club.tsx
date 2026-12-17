import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { z } from "zod";
import { useAuthSession } from "@/lib/auth";
import { CARD_SIZE, RECIPES, cardPunches, isUnlocked, nextUnlock, type Recipe } from "@/lib/cafe-club";
import { cafeCardFn, cafeStaffCodeFn, claimCafeStampFn } from "@/lib/cafe-club.functions";
import urbanPortrait from "@/assets/urban-voxel-bartender.webp.asset.json";

export const Route = createFileRoute("/cafe-club")({
  validateSearch: z.object({ code: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Cafe Club · Secret Menu & Loyalty Card | BITMAPWIN" },
      { name: "description", content: "Collect visit stamps and discover Made Urban by Aroma cinnamon tequila at five stamps, plus the Vault and Black Book." },
      { property: "og:title", content: "Cafe Club · Secret Menu & Loyalty Card" },
      { property: "og:description", content: "One stamp per visit. Three stamps open the Vault, a full card opens the Black Book." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:url", content: "https://bitmapwin.app/cafe-club" },
    ],
    links: [{ rel: "canonical", href: "https://bitmapwin.app/cafe-club" }],
  }),
  component: CafeClub,
});

function tierOf(r: Recipe) { return r.unlockAt === 0 ? "HOUSE LIST" : r.unlockAt >= CARD_SIZE ? "BLACK BOOK" : "THE VAULT"; }

function CafeClub() {
  const { user, loading } = useAuthSession();
  const search = Route.useSearch();
  const qc = useQueryClient();
  const getCard = useServerFn(cafeCardFn), claim = useServerFn(claimCafeStampFn), getStaff = useServerFn(cafeStaffCodeFn);
  const card = useQuery({ queryKey: ["cafe-card", user?.id], queryFn: () => getCard(), enabled: !!user });
  const staff = useQuery({ queryKey: ["cafe-staff", user?.id], queryFn: () => getStaff(), enabled: !!user });
  const [code, setCode] = useState(search.code ?? "");
  const stamp = useMutation({ mutationFn: (c: string) => claim({ data: { code: c } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["cafe-card"] }) });
  const stamps = card.data?.stamps ?? 0;
  const next = nextUnlock(stamps);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 space-y-8">
      <header className="space-y-2">
        <p className="font-mono text-xs tracking-widest text-primary">CAFE CLUB</p>
        <h1 className="font-display text-3xl sm:text-4xl">Secret Menu & Loyalty Card</h1>
        <p className="text-muted-foreground max-w-2xl">Scan the code at the bar once per visit. Three stamps open the Vault, five open the next pour, and a full card of {CARD_SIZE} opens the Black Book. Show your card to the bartender to order.</p>
        <p className="text-sm text-muted-foreground max-w-2xl">Made Urban by Aroma: discover Urban's off-menu cinnamon tequila at five stamps. Menu access is not a free-drink voucher; ask staff about price and availability. Alcohol service is for adults of legal drinking age only.</p>
      </header>

      <section aria-label="Meet Urban" className="grid gap-5 rounded-lg border border-primary/30 bg-card/70 p-4 backdrop-blur-sm sm:grid-cols-[180px_minmax(0,1fr)] sm:items-center sm:p-5">
        <figure className="mx-auto w-full max-w-[240px] sm:max-w-none">
          <img src={urbanPortrait.url} alt="Urban smiling behind the bar, reimagined as a voxel bartender" width={768} height={768} fetchPriority="high" className="aspect-square w-full rounded-md border border-border object-cover" />
          <figcaption className="mt-2 font-mono text-[10px] text-muted-foreground">AI-STYLED PORTRAIT · OASIS RESIDENT</figcaption>
        </figure>
        <div className="min-w-0 space-y-3">
          <p className="font-mono text-xs tracking-widest text-primary">MADE URBAN BY AROMA</p>
          <h2 className="font-display text-3xl">Meet Urban. Behind the pour.</h2>
          <p className="text-sm leading-normal text-muted-foreground">Hospitality since childhood. Behind the bar at Aroma and Meat Point, and creator of Domača Cimetova Tequila — sweet, cinnamon-forward and refreshing.</p>
          <p className="text-sm leading-normal">My house recipe stays behind the bar. Discover the cinnamon tequila in the five-stamp Vault, then ask staff about the current serve.</p>
          <Link to="/biternam/cafe" className="inline-flex min-h-11 items-center rounded-md border border-primary/50 px-3 py-2 font-mono text-xs text-primary hover:bg-primary/10">VISIT THE BITERNAM CAFÉ →</Link>
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card/70 backdrop-blur-sm p-5 space-y-4" aria-label="Punch card">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h2 className="font-mono text-sm tracking-widest truncate">PATRON CARD</h2>
          <span className="font-mono text-sm text-primary shrink-0">{cardPunches(stamps)} / {CARD_SIZE}</span>
        </div>
        <ol className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {Array.from({ length: CARD_SIZE }, (_, i) => (
            <li key={i} className={`aspect-square rounded-full border flex items-center justify-center font-mono text-xs ${i < stamps ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>{i < stamps ? "✓" : i + 1}</li>
          ))}
        </ol>
        {loading ? null : !user ? (
          <p className="text-sm text-muted-foreground"><Link to="/auth" className="text-primary underline">Sign in</Link> to collect stamps. The house list below is open to everyone.</p>
        ) : card.data?.stampedToday ? (
          <p className="text-sm text-accent-foreground">Stamped today. See you next visit.</p>
        ) : (
          <form className="flex flex-col sm:flex-row gap-2" onSubmit={(e) => { e.preventDefault(); stamp.mutate(code); }}>
            <label className="sr-only" htmlFor="cafe-code">Today's bar code</label>
            <input id="cafe-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="TODAY'S BAR CODE" maxLength={12}
              className="flex-1 rounded-md border border-border bg-background px-3 py-2 font-mono uppercase tracking-widest" />
            <button type="submit" disabled={stamp.isPending || code.trim().length < 4} className="rounded-md bg-primary px-4 py-2 font-mono text-sm text-primary-foreground disabled:opacity-50">STAMP MY CARD</button>
          </form>
        )}
        {stamp.data ? <p role="status" className={`font-mono text-xs ${stamp.data.ok ? "text-primary" : "text-destructive"}`}>{stamp.data.reason}</p> : null}
        {user && next ? <p className="text-xs text-muted-foreground">{next.unlockAt - stamps} more stamp{next.unlockAt - stamps === 1 ? "" : "s"} to unlock the next pour.</p> : null}
      </section>

      <section className="space-y-3" aria-label="Menu">
        <h2 className="font-mono text-sm tracking-widest">THE MENU</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {RECIPES.map((r) => {
            const open = isUnlocked(r, user ? stamps : 0);
            return (
              <article key={r.id} className={`rounded-lg border p-4 space-y-2 ${open ? "border-border bg-card" : "border-dashed border-border bg-muted/30"}`}>
                <p className="font-mono text-[10px] tracking-widest text-primary">{tierOf(r)}</p>
                <h3 className="font-display text-xl">{open ? r.name : "Sealed pour"}</h3>
                {open ? (
                  <>
                    <p className="font-mono text-xs text-muted-foreground">{r.method} · {r.glass} · {r.ice}</p>
                    <ul className="text-sm list-disc pl-4">{r.spec.map((s) => <li key={s}>{s}</li>)}</ul>
                    <p className="text-sm"><span className="text-muted-foreground">Garnish:</span> {r.garnish}</p>
                    <p className="text-xs text-muted-foreground italic">{r.note}</p>
                    {r.pairing ? <p className="text-sm border-t border-border pt-2">{r.pairing}</p> : null}
                    {r.orderPhrase ? <p className="text-sm text-primary">Show your card and ask: “{r.orderPhrase}”</p> : null}
                  </>
                ) : <p className="text-sm text-muted-foreground">Unlocks at {r.unlockAt} stamps.</p>}
              </article>
            );
          })}
        </div>
      </section>

      {staff.data?.ok && staff.data.code ? <StaffPanel code={staff.data.code} day={staff.data.day} /> : null}
    </main>
  );
}

function StaffPanel({ code, day }: { code: string; day: string | null }) {
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => { void QRCode.toDataURL(`${window.location.origin}/cafe-club?code=${code}`, { margin: 1, width: 220 }).then(setQr); }, [code]);
  return (
    <section className="rounded-lg border border-primary/50 bg-card p-5 grid sm:grid-cols-[auto_minmax(0,1fr)] gap-5 items-center" aria-label="Behind the bar">
      {qr ? <img src={qr} alt="Today's check-in QR code" width={220} height={220} className="rounded bg-background" /> : <div className="size-[220px]" />}
      <div className="space-y-2 min-w-0">
        <p className="font-mono text-xs tracking-widest text-primary">BEHIND THE BAR · ADMINS ONLY</p>
        <p className="font-mono text-4xl tracking-[0.3em]">{code}</p>
        <p className="text-sm text-muted-foreground">Today's code ({day}, UTC). Show this QR after a guest's visit; it changes at midnight UTC and each guest can stamp once per day. Permanent table cards should link to /cafe-club without this daily code.</p>
      </div>
    </section>
  );
}
