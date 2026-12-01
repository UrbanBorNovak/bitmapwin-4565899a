import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuthSession } from "@/lib/auth";
import { ADVENT_DOORS, ADVENT_MOTIFS, adventImageUrl, doorOpensAt, isDoorOpen } from "@/lib/advent";
import { AdventInscribe } from "@/components/xmas/AdventInscribe";
import { XmasTeaser } from "@/components/xmas/XmasTeaser";
import { Snowfall } from "@/components/xmas/Snowfall";

export const Route = createFileRoute("/xmas")({
  head: () => ({
    meta: [
      { title: "Unhinged Advent Calendar — bitmapwin" },
      { name: "description", content: "24 days of unhinged Bitcoin-native chaos in the Oasis and Biternam. Sign up for your Advent Ration Card." },
      { property: "og:title", content: "Unhinged Advent Calendar — bitmapwin" },
      { property: "og:description", content: "One unhinged story drops every day of December. Get your Ration Card." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: XmasPage,
});

function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function countdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return `${d}D ${String(h).padStart(2, "0")}H ${String(m).padStart(2, "0")}M ${String(s % 60).padStart(2, "0")}S`;
}

function XmasPage() {
  const now = useNow();
  const { user, loading } = useAuthSession();
  const [count, setCount] = useState<number | null>(null);
  const [card, setCard] = useState<number | null>(null);
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [snow, setSnow] = useState(true);

  async function refresh() {
    const { data } = await supabase.rpc("advent_signup_count");
    setCount(typeof data === "number" ? data : null);
    if (user) {
      const { data: n } = await supabase.rpc("advent_card_number");
      setCard(typeof n === "number" && n > 0 ? n : null);
    } else setCard(null);
  }
  useEffect(() => { void refresh(); }, [user?.id]);

  async function signUp() {
    if (!user) return;
    setBusy(true); setErr(null);
    const { error } = await supabase.from("advent_signups").insert({ user_id: user.id, handle: handle.trim().slice(0, 24) });
    if (error && !error.message.includes("duplicate")) setErr("SIGNUP FAILED — TRY AGAIN");
    await refresh();
    setBusy(false);
  }

  const start = doorOpensAt(1);
  const door = openDay ? ADVENT_DOORS.find((d) => d.day === openDay) : null;

  return (
    <main className="relative min-h-screen bg-background text-foreground px-4 py-10 font-mono">
      <Snowfall enabled={snow} />
      <div className="relative z-10 mx-auto max-w-5xl space-y-8">
        <header className="frost-panel p-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <p className="min-w-0 text-xs tracking-widest text-signal">❄ // WINTER HOLIDAYS · TERMINAL 24 · DECEMBER ANOMALY FEED</p>
            <button onClick={() => setSnow((v) => !v)} aria-pressed={snow} className="shrink-0 text-[10px] tracking-widest text-muted-foreground hover:text-signal">[ SNOW {snow ? "ON" : "OFF"} ]</button>
          </div>
          <h1 className="mt-2 font-display text-3xl md:text-5xl font-bold">UNHINGED ADVENT CALENDAR</h1>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground font-sans">
            Every day in December, something goes badly wrong in the Oasis and Biternam. One door, one story, one disaster. Sign up to get your Advent Ration Card.
          </p>
          <div className="mt-5 flex flex-wrap gap-6 text-sm">
            <div><span className="text-muted-foreground">FIRST DOOR IN </span><span className="text-signal">{now === null ? "…" : now >= start ? "OPEN NOW" : countdown(start - now)}</span></div>
            <div><span className="text-muted-foreground">SIGNED UP </span><span className="text-primary">{count ?? "…"}</span></div>
          </div>
        </header>

        <XmasTeaser />

        <section className="frost-panel p-6">
          <h2 className="text-sm tracking-widest text-signal">❄ WINTER HOLIDAY RATION CARD</h2>
          {loading ? <p className="mt-3 text-sm text-muted-foreground">CHECKING…</p> : !user ? (
            <div className="mt-3 space-y-3">
              <p className="text-sm text-muted-foreground font-sans">Sign in to claim your card.</p>
              <Link to="/auth" className="btn-term">[ SIGN IN ]</Link>
            </div>
          ) : card ? (
            <div className="frost-door-open mt-3 inline-block px-6 py-4">
              <p className="text-xs text-muted-foreground">CARD NO.</p>
              <p className="text-4xl text-primary">#{String(card).padStart(4, "0")}</p>
              <p className="mt-1 text-xs text-signal">YOU'RE ON THE LIST. CHAOS STARTS DEC 1.</p>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <input value={handle} onChange={(e) => setHandle(e.target.value)} maxLength={24} placeholder="CALLSIGN (OPTIONAL)"
                className="border border-border bg-background px-3 py-2 text-sm" />
              <button onClick={signUp} disabled={busy} className="btn-term">{busy ? "[ STAMPING… ]" : "[ CLAIM RATION CARD ]"}</button>
              {err && <p className="w-full text-xs text-destructive">{err}</p>}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-sm tracking-widest text-signal">❄ THE 24 FROZEN DOORS</h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
            {ADVENT_DOORS.map((d) => {
              const open = now !== null && isDoorOpen(d.day, now);
              return (
                <button key={d.day} disabled={!open} onClick={() => setOpenDay(d.day)}
                  className={`relative aspect-square overflow-hidden p-2 text-left transition backdrop-blur-sm ${open ? "frost-door-open hover:-translate-y-0.5" : "frost-door-locked opacity-70"} ${openDay === d.day ? "ring-2 ring-primary" : ""}`}>
                  {open && <img src={adventImageUrl(d.day)} alt="" width={16} height={16} className="pointer-events-none absolute right-2 top-2 h-1/2 w-1/2 opacity-90 [image-rendering:pixelated]" />}
                  <span className="relative text-2xl">{String(d.day).padStart(2, "0")}</span>
                  <span className="relative block text-[10px] text-muted-foreground">{open ? "🎁 THAWED" : "❄ FROZEN"}</span>
                </button>
              );
            })}
          </div>
          {door && (
            <div className="frost-panel mt-4 p-5">
              <p className="text-xs text-signal">DAY {door.day}</p>
              <h3 className="mt-1 font-display text-xl">{door.title}</h3>
              <p className="mt-2 text-sm font-sans">{door.story}</p>
              <AdventInscribe key={door.day} day={door.day} motif={ADVENT_MOTIFS[door.day - 1] ?? "Winter"} />
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
