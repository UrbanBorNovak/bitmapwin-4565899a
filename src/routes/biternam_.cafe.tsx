import { HeistPanel } from "@/components/biternam/HeistPanel";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CafeInterior } from "@/components/biternam/CafeInterior";
import { GearLocker } from "@/components/biternam/GearLocker";
import { TracyCom } from "@/components/game/TracyCom";
import { useServerFn } from "@tanstack/react-start";
import { heldItems, missionScript, missionStepFor, npcById, questStore, stepKey } from "@/lib/biternam-quests";
import { recordQuestStepFn } from "@/lib/biternam-npc.functions";
import { playSfx, setCafeMusicHot, startCafeMusic, stopCafeMusic } from "@/lib/retro-sfx";
import { VERBS, type Verb } from "@/lib/museum-verbs";
import { CAFE_HOTSPOT_NAMES, resolveCafeVerb, type CafeHotspot } from "@/lib/cafe-verbs";
import { ZapDialog } from "@/components/lightning/ZapDialog";
import { DONATION_ADDRESS } from "@/lib/donations";
import { CAFE_TIP_ADDRESS, QUICK_TIP_SATS, celebrateTip } from "@/lib/tip-banner";
import urbanPortrait from "@/assets/urban-voxel-bartender.webp.asset.json";
import { UrbanBartender } from "@/components/biternam/UrbanBartender";

export const Route = createFileRoute("/biternam_/cafe")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Bit-Café Interior · Biternam | BITMAPWIN" },
      { name: "description", content: "Meet Urban at the Biternam Café bar, discover Made Urban by Aroma's cinnamon tequila, and explore a retro point-and-click room." },
      { property: "og:title", content: "Bit-Café Interior · Biternam" },
      { property: "og:description", content: "Talk to Urban, the resident bartender behind Made Urban by Aroma, and discover his off-menu cinnamon tequila in Biternam Café." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CafePage,
});

const KEY = "biternam.cafe.v1";

function CafePage() {
  const dev9 = npcById("dev9")!;
  const navigate = useNavigate();
  const [call, setCall] = useState(0);
  const [tipOpen, setTipOpen] = useState(false);
  const [urbanOpen, setUrbanOpen] = useState(false);
  const urbanButton = useRef<HTMLButtonElement>(null);
  const [verb, setVerb] = useState<Verb>("look");
  const [item, setItem] = useState<string | null>(null);
  const [hover, setHover] = useState<CafeHotspot | null>(null);
  const [held, setHeld] = useState<string[]>([]);
  const [distracted, setDistracted] = useState(false);
  const [falling, setFalling] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [say, setSay] = useState("Choose a verb, then click something in the café.");
  const recordStep = useServerFn(recordQuestStepFn);
  // Frozen when the call opens so the step advancing mid-call never swaps the script.
  const [mission, setMission] = useState<{ m: ReturnType<typeof missionStepFor>; held: ReturnType<typeof heldItems> } | null>(null);

  // Same server mirror as the Oasis: every advanced step is recorded in order; retried on errors or the 2s pacing rule.
  useEffect(() => questStore.onAdvance((quest, done, step) => {
    const index = (questStore.get().step[quest.id] ?? 1) - 1;
    const data = { quest: quest.id, index, key: stepKey(step) };
    const send = (left: number) => recordStep({ data })
      .then((r) => { if (!r.ok && (r.status === "too_fast" || r.status === "out_of_order" || r.status === "error") && left > 0) setTimeout(() => send(left - 1), 2500); })
      .catch(() => { if (left > 0) setTimeout(() => send(left - 1), 2500); });
    void send(3);
    setSay(done ? `QUEST COMPLETE · ${quest.title}` : `QUEST UPDATED · ${quest.title}${step.gives ? " · new item on your wrist" : ""}`);
  }), [recordStep]);

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(KEY) || "{}"); setHeld(s.held ?? []); setDistracted(!!s.distracted); } catch { /* fresh */ }
    setLoaded(true);
  }, []);
  // Save only after loading, or the first render's defaults overwrite saved room progress.
  useEffect(() => { if (loaded) localStorage.setItem(KEY, JSON.stringify({ held, distracted })); }, [loaded, held, distracted]);
  // Lounge music starts on the first tap (browsers block autoplay) and respects the site-wide mute.
  useEffect(() => {
    const go = () => { if (localStorage.getItem("bitmapwin:sound-muted") !== "1") startCafeMusic(); };
    window.addEventListener("pointerdown", go, { once: true });
    return () => { window.removeEventListener("pointerdown", go); stopCafeMusic(); };
  }, []);
  useEffect(() => { setCafeMusicHot(distracted); }, [distracted]);

  const hitAs = (v: Verb, it: string | null, h: CafeHotspot) => {
    if (falling) return;
    const r = resolveCafeVerb(v, h, { held, distracted, item: it });
    if (r.text) setSay(r.text);
    playSfx(r.effect === "talk" || r.effect === "urban-talk" ? "talk" : r.effect === "pickup-coin" ? "pickup" : r.effect === "distract" ? "dance" : r.effect === "trapdoor" ? "fall" : r.effect === "exit" ? "door" : r.effect ? "verb" : "deny");
    if (r.effect === "urban-talk") setUrbanOpen(true);
    if (r.effect === "talk") { const p = questStore.get(); setMission({ m: missionStepFor("dev9", p), held: heldItems(p) }); setCall(Date.now()); }
    if (r.effect === "exit") navigate({ to: "/oasis" });
    if (r.effect === "pickup-coin") setHeld((p) => [...p, "coin"]);
    if (r.effect === "distract") { setDistracted(true); setHeld((p) => p.filter((x) => x !== "coin")); }
    if (r.effect === "trapdoor") { setFalling(true); setTimeout(() => { setFalling(false); setSay("You land in the doorway, dusty but unconfirmed. Cindy: 'Told you. Never trust a VIP hatch.'"); }, 1800); }
    setItem(null);
  };
  const hit = (h: CafeHotspot) => hitAs(verb, item, h);

  // Dev-only play-test hook (3D picking is unreliable in headless software rendering).
  const actRef = useRef(hitAs); actRef.current = hitAs;
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __cafeTest?: unknown }).__cafeTest = { questStore, act: (v: Verb, h: CafeHotspot, it: string | null = null) => actRef.current(v, it, h) };
  }, []);

  // Fit the room to the visible window: the page-size zoom on <html> makes plain 100vh overflow and hides the verb bar.
  const mainRef = useRef<HTMLElement>(null);
  const [fitH, setFitH] = useState<number | null>(null);
  useEffect(() => {
    const fit = () => {
      const el = mainRef.current; if (!el) return;
      const z = Number((document.documentElement.style as CSSStyleDeclaration & { zoom: string }).zoom) || 1;
      const vh = (window.visualViewport?.height ?? window.innerHeight) / z;
      let top = 0; for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) top += n.offsetTop;
      setFitH(Math.max(320, Math.floor(vh - top)));
    };
    fit(); window.addEventListener("resize", fit); window.visualViewport?.addEventListener("resize", fit);
    return () => { window.removeEventListener("resize", fit); window.visualViewport?.removeEventListener("resize", fit); };
  }, []);

  const sentence =  item ? `USE SAT TOKEN ON ${hover ? CAFE_HOTSPOT_NAMES[hover] : "…"}` : `${VERBS.find((v) => v.id === verb)!.label} ${hover ? CAFE_HOTSPOT_NAMES[hover] : ""}`;

  return (
    <main ref={mainRef} style={{ height: fitH ?? undefined }} className="@container relative flex h-[calc(100dvh-4rem)] min-h-[360px] flex-col bg-background">
      <header className="shrink-0 border-b border-border bg-card px-3 py-2">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2 @min-[750px]:grid-cols-[minmax(0,1fr)_auto] @min-[750px]:items-center">
        <div className="min-w-0 font-mono">
          <div className="text-[11px] tracking-[0.3em] text-signal">BITERNAM · CHAPTER 2</div>
          <h1 className="font-display text-lg text-foreground @min-[650px]:text-2xl">BIT-CAFÉ · DABBER'S BOOTH</h1>
          {distracted ? <div className="mt-1 text-[11px] text-primary">★ DROID DISTRACTED · BOOTH OPEN</div> : null}
        </div>
        <nav aria-label="Café destinations" className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <Link to="/biternam" className="rounded border border-border px-2 py-2 hover:border-signal">[ STORY ]</Link>
          <button onClick={() => { playSfx("verb"); setTipOpen(true); }} className="rounded border border-primary/60 px-2 py-2 text-primary hover:border-primary">[ ⚡ TIP {QUICK_TIP_SATS.toLocaleString("en-US")} SATS ]</button>
          <details className="relative">
            <summary className="cursor-pointer list-none rounded border border-border px-2 py-2 text-signal">[ GO TO + ]</summary>
            <div className="absolute right-0 top-full z-40 mt-1 grid w-48 gap-1 rounded border border-border bg-card p-2 shadow-lg">
              <Link to="/biternam/lounge" onClick={() => playSfx("door")} className="rounded px-2 py-2 text-primary hover:bg-primary/10">VIP LOUNGE</Link>
              <Link to="/launch" onClick={() => playSfx("door")} className="rounded px-2 py-2 text-signal hover:bg-signal/10">GRANDSTAND</Link>
              <Link to="/toon" hash="episode-machine" onClick={() => playSfx("door")} className="rounded px-2 py-2 hover:bg-primary/10">EPISODE MACHINE</Link>
              <Link to="/oasis" className="rounded px-2 py-2 text-signal hover:bg-signal/10">OASIS</Link>
            </div>
          </details>
        </nav>
        </div>
      </header>
      <div className="shrink-0"><HeistPanel room="cafe" ready={true} docked /></div>
      <div data-testid="cafe-room" className="relative min-h-[180px] flex-1 overflow-hidden">
        <CafeInterior onHit={hit} onHover={(h) => { if (h) playSfx("hover"); setHover(h); }} hover={hover} hasCoin={held.includes("coin") || distracted} distracted={distracted} falling={falling} focusUrban={urbanOpen} />
        {falling ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/70">
            <div className="animate-bounce font-display text-5xl tracking-widest text-primary">RE-ORG!</div>
          </div>
        ) : null}
        <ZapDialog open={tipOpen} onOpenChange={setTipOpen} to="THE BIT-CAFÉ TV" address={CAFE_TIP_ADDRESS} comment="Tip from the Bit-Café · BITMAPWIN"
          defaultSats={QUICK_TIP_SATS} presets={[1000, 2100, 5000]} onchainAddress={DONATION_ADDRESS} askName
          onPaid={(s, who) => { celebrateTip(who, s, "cafe"); setSay(`dev9: "${s} sats? The house thanks you, Blockrunner."`); }} />
        {call ? (
          <div className="absolute right-4 top-16 z-50">
            <TracyCom key={call} voice={dev9.voice}
              script={mission?.m ? missionScript(dev9, mission.m.step, mission.held) : dev9.script}
              onNode={(id) => { const st = mission?.m?.step; if (st?.kind === "give" && id === "ok") questStore.record("give", `dev9>${st.item}`); }}
              onEnd={() => { questStore.record("talk", "dev9"); setCall(0); setMission(null); }} />
          </div>
        ) : null}
      </div>
      <UrbanBartender open={urbanOpen} onOpenChange={setUrbanOpen} returnFocus={() => urbanButton.current?.focus()} />
      <div data-testid="cafe-controls" className="relative z-10 grid shrink-0 grid-cols-[minmax(0,1fr)] gap-2 border-t border-border bg-card/90 p-2 font-mono backdrop-blur @min-[650px]:grid-cols-[260px_minmax(0,1fr)]" style={{ paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom))" }}>
        <button ref={urbanButton} onClick={() => hitAs("talk", null, "urban")} aria-label="Talk to Urban" aria-haspopup="dialog" className="grid max-w-full grid-cols-[64px_minmax(0,1fr)] items-center gap-3 rounded border border-primary/40 bg-background/70 px-2 py-2 text-left hover:border-primary focus-visible:outline-2 focus-visible:outline-signal @min-[650px]:grid-cols-[88px_minmax(0,1fr)]">
          <img src={urbanPortrait.url} alt="Urban's AI-styled voxel bartender portrait" width={88} height={88} fetchPriority="high" className="size-16 rounded object-cover @min-[650px]:size-22" />
          <span className="min-w-0 text-[10px] leading-normal"><span className="block text-primary">URBAN · YOUR BARTENDER</span><span className="mt-1 block text-muted-foreground">Made Urban by Aroma</span><span className="mt-2 block text-xs text-signal">TALK & DISCOVER →</span></span>
        </button>
        <div className="min-w-0">
        <div className="mb-1 text-center text-[11px] tracking-widest text-signal">{sentence}</div>
        <div aria-live="polite" className="mb-2 min-h-[1.25rem] text-center text-[12px] leading-normal text-foreground">{say}</div>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <GearLocker inline />
          {VERBS.map((v) => (
            <button key={v.id} onClick={() => { playSfx("verb"); setVerb(v.id); setItem(null); }}
              aria-pressed={verb === v.id && !item} className={`min-h-8 rounded border px-2 py-1.5 text-[11px] tracking-widest ${verb === v.id && !item ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:border-signal hover:text-foreground"}`}>
              [ {v.label} ]
            </button>
          ))}
          <span className="mx-2 h-6 w-px bg-border" />
          <span className="text-[11px] text-muted-foreground">INVENTORY:</span>
          {held.includes("coin") ? (
            <button onClick={() => { setVerb("use"); setItem(item ? null : "coin"); }}
              className={`rounded border px-3 py-1.5 text-[12px] ${item === "coin" ? "border-primary bg-primary/15 text-primary" : "border-border text-foreground hover:border-signal"}`}>
              ◉ SAT TOKEN
            </button>
          ) : <span className="text-[11px] text-muted-foreground">EMPTY</span>}
        </div>
        </div>
      </div>
    </main>
  );
}
