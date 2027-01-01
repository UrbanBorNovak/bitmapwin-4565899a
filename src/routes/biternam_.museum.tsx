import { GrandstandBadge } from "@/components/biternam/GrandstandBadge";
import { HeistPanel } from "@/components/biternam/HeistPanel";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { playSfx, startCafeMusic, stopCafeMusic } from "@/lib/retro-sfx";
import { useFitHeight } from "@/hooks/use-fit-height";
import { useEffect, useState } from "react";
import { MuseumInterior } from "@/components/biternam/MuseumInterior";
import { TracyCom } from "@/components/game/TracyCom";
import { npcById, questStore } from "@/lib/biternam-quests";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { hideoutStatusFn } from "@/lib/hideout-progress.functions";
import { HIDEOUT_STEPS } from "@/lib/hideout-progress";
import { HOTSPOT_NAMES, SIGNATURE_PLAQUES, VERBS, resolveVerb, type Hotspot, type Verb } from "@/lib/museum-verbs";

export const Route = createFileRoute("/biternam_/museum")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { focus?: "signatures" } => (s["focus"] === "signatures" ? { focus: "signatures" } : {}),
  head: () => ({
    meta: [
      { title: "Bit Museum Interior · Biternam Chapter 1 | BITMAPWIN" },
      { name: "description", content: "Step inside the Bit Museum: a retro point-and-click room with a verb bar, hidden glyphs and a talkative curator." },
      { property: "og:title", content: "Bit Museum Interior · Biternam" },
      { property: "og:description", content: "A 1992-style adventure room in BITERNAM. Look, talk, pick up and use items to crack the inscription glass." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MuseumPage,
});

const KEY = "biternam.museum.v1";

function MuseumPage() {
  const curator = npcById("curator")!;
  const navigate = useNavigate();
  const [call, setCall] = useState(0);
  const [verb, setVerb] = useState<Verb>("look");
  const [item, setItem] = useState<string | null>(null);
  const [hover, setHover] = useState<Hotspot | null>(null);
  const [held, setHeld] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [say, setSay] = useState("Choose a verb, then click something in the room.");
  const hideout = useServerFn(hideoutStatusFn);
  const [exhibitOpen, setExhibitOpen] = useState(false);
  const [plaque, setPlaque] = useState(-1);
  const { focus } = Route.useSearch();
  const [focusCase, setFocusCase] = useState(focus === "signatures");

  // The exhibit opens only when CH.12 is solved on the signed-in account. No BIT.
  useEffect(() => {
    let live = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      try { const r = await hideout({ data: { room: "canon" } }); if (live && r.ok && r.count >= HIDEOUT_STEPS.canon.length) { setExhibitOpen(true); if (focus === "signatures") setSay("Astral: \"The Night of Two Signatures. LOOK AT the case, one plaque at a time.\""); } } catch { /* stays draped */ }
    });
    return () => { live = false; };
  }, [hideout]);

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(KEY) || "{}"); setHeld(s.held ?? []); setSolved(!!s.solved); } catch { /* fresh */ }
  }, []);
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify({ held, solved })); }, [held, solved]);
  useEffect(() => { document.body.style.cursor = hover ? (verb === "talk" ? "help" : "crosshair") : ""; return () => { document.body.style.cursor = ""; }; }, [hover, verb]);

  useEffect(() => {
    const go = () => { if (localStorage.getItem("bitmapwin:sound-muted") !== "1") startCafeMusic("museum"); };
    window.addEventListener("pointerdown", go, { once: true });
    return () => { window.removeEventListener("pointerdown", go); stopCafeMusic(); };
  }, []);

  const hit = (h: Hotspot) => {
    if (h !== "signatures") setFocusCase(false);
    const r = resolveVerb(verb, h, { held, solved, item, exhibitOpen });
    playSfx(r.effect === "talk" ? "talk" : r.effect?.startsWith("pickup") ? "pickup" : r.effect === "exit" ? "door" : r.effect ? "verb" : "deny");
    if (r.text) setSay(r.text);
    if (r.effect === "talk") setCall(Date.now());
    if (r.effect === "exit") navigate({ to: "/oasis" });
    if (r.effect === "pickup-lens") setHeld((p) => [...p, "lens"]);
    if (r.effect === "solve") setSolved(true);
    if (r.effect === "exhibit") { const n = (plaque + 1) % SIGNATURE_PLAQUES.length; setPlaque(n); setSay(SIGNATURE_PLAQUES[n]!); }
    setItem(null);
  };

  const [mainRef, fitH] = useFitHeight<HTMLElement>();
  const sentence = item ? `USE EXPLORER LENS ON ${hover ? HOTSPOT_NAMES[hover] : "…"}` : `${VERBS.find((v) => v.id === verb)!.label} ${hover ? HOTSPOT_NAMES[hover] : ""}`;

  return (
    <main ref={mainRef} style={{ height: fitH ?? undefined }} className="relative flex h-[calc(100dvh-4rem)] flex-col overflow-hidden bg-background">
      <div className="relative min-h-0 flex-1">
        <HeistPanel room="museum" ready={true} />
        <MuseumInterior onHit={hit} onHover={(h) => { if (h) playSfx("hover"); setHover(h); }} hover={hover} hasLens={held.includes("lens")} solved={solved} exhibitOpen={exhibitOpen} plaque={plaque} focus={focusCase} />
        <div className="pointer-events-none absolute left-4 top-4 font-mono">
          <div className="text-[11px] tracking-[0.3em] text-signal">BITERNAM · CHAPTER 1</div>
          <div className="font-display text-2xl text-foreground">BIT MUSEUM · ARCHIVE HALL</div>
          {solved ? <div className="mt-1 text-[11px] text-primary">★ INSCRIPTION GLASS DECIPHERED</div> : null}
          {exhibitOpen ? <div className="mt-1 text-[11px] text-signal">◆ NOW SHOWING · THE NIGHT OF TWO SIGNATURES{plaque >= 0 ? ` · ${Math.min(plaque + 1, 5)}/5` : ""}</div> : null}
          <GrandstandBadge className="mt-2" />
        </div>
        <Link to="/biternam" className="absolute right-4 top-4 rounded border border-border bg-background/70 px-3 py-1 font-mono text-[11px] hover:border-signal">[ STORY ]</Link>
        {call ? (
          <div className="absolute right-4 top-16 z-50">
            <TracyCom key={call} script={curator.script} voice={curator.voice} onEnd={() => { questStore.record("talk", "curator"); setCall(0); }} />
          </div>
        ) : null}
      </div>
      <div className="relative z-10 shrink-0 border-t border-border bg-card/90 p-2 font-mono backdrop-blur sm:p-3" style={{ paddingBottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}>
        <div className="mb-2 text-center text-[12px] tracking-widest text-signal">{sentence}</div>
        <div className="mb-2 min-h-[1.25rem] text-center text-[13px] text-foreground">{say}</div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {VERBS.map((v) => (
            <button key={v.id} onClick={() => { playSfx("verb"); setVerb(v.id); setItem(null); }}
              className={`rounded border px-3 py-1.5 text-[12px] tracking-widest ${verb === v.id && !item ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:border-signal hover:text-foreground"}`}>
              [ {v.label} ]
            </button>
          ))}
          <span className="mx-2 h-6 w-px bg-border" />
          <span className="text-[11px] text-muted-foreground">INVENTORY:</span>
          {held.includes("lens") ? (
            <button onClick={() => { setVerb("use"); setItem(item ? null : "lens"); }}
              className={`rounded border px-3 py-1.5 text-[12px] ${item === "lens" ? "border-primary bg-primary/15 text-primary" : "border-border text-foreground hover:border-signal"}`}>
              ◎ EXPLORER LENS
            </button>
          ) : <span className="text-[11px] text-muted-foreground">EMPTY</span>}
        </div>
      </div>
    </main>
  );
}
