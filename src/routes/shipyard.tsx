import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useMemo, useState } from "react";
import { Anchor, Copy, Download, Shuffle, Upload } from "lucide-react";
import { toast } from "sonner";
import { PerformancePanel } from "@/components/shipyard/PerformancePanel";
import { BlueprintInscribe } from "@/components/shipyard/BlueprintInscribe";
import { Button } from "@/components/ui/button";
import { usvSectionLengths } from "@/lib/shipyard-usv";
import { UsvSystemsPanel } from "@/components/shipyard/UsvSystemsPanel";
import { PROPULSION, AUTONOMY, normalizeUsvConfig } from "@/lib/shipyard-usv-config";
import { ARCHETYPES, LIMITS, TYPE_LABEL, VESSEL_TYPES, type VesselType, blueprintJson, hullFromHeight, hydrostatics, normalizeHull, parseBlueprint, type Hull, type KeelForm } from "@/lib/shipyard";

const ShipyardDrydock = lazy(() => import("@/components/shipyard/ShipyardDrydock"));

export const Route = createFileRoute("/shipyard")({
  head: () => ({
    meta: [
      { title: "Ordinal Shipyard — Vessel Blueprint Studio | BitmapWin" },
      { name: "description", content: "Design vessel hulls and modular autonomous research concepts in 3D, inspect preliminary hydrostatics, and export BW-VESSEL-1 blueprints." },
      { property: "og:title", content: "Ordinal Shipyard — Vessel Blueprint Studio" },
      { property: "og:description", content: "Parametric hulls, three-section research USVs, preliminary hydrostatic estimates and BW-VESSEL-1 blueprints." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ShipyardPage,
});

const n = (v: number, d = 1) => v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
const RATING: Record<string, { label: string; tone: string }> = {
  seaworthy: { label: "SEAWORTHY", tone: "text-accent" },
  "low-freeboard": { label: "LOW FREEBOARD", tone: "text-primary" },
  tender: { label: "TENDER · LOW GM", tone: "text-primary" },
  unstable: { label: "UNSTABLE · NEGATIVE GM", tone: "text-destructive" },
};

type NumKey = "loa" | "beam" | "depth" | "draft" | "cb" | "kgRatio" | "decks" | "bridgeAt" | "masts";
const SLIDERS: { key: NumKey; label: string; unit: string; step: number; d: number }[] = [
  { key: "loa", label: "Length overall", unit: "m", step: 1, d: 0 },
  { key: "beam", label: "Beam", unit: "m", step: 0.1, d: 1 },
  { key: "depth", label: "Depth (keel → deck)", unit: "m", step: 0.1, d: 1 },
  { key: "draft", label: "Draft", unit: "m", step: 0.1, d: 1 },
  { key: "cb", label: "Block coefficient Cb", unit: "", step: 0.01, d: 2 },
  { key: "kgRatio", label: "Centre of gravity (share of depth)", unit: "", step: 0.01, d: 2 },
  { key: "decks", label: "Superstructure tiers", unit: "", step: 1, d: 0 },
  { key: "bridgeAt", label: "Superstructure position (stern → bow)", unit: "", step: 0.01, d: 2 },
  { key: "masts", label: "Masts", unit: "", step: 1, d: 0 },
];

const CATEGORIES: { id: string; label: string; types: VesselType[] }[] = [
  { id: "all", label: "ALL", types: [] },
  { id: "naval", label: "NAVAL", types: ["naval"] },
  { id: "merchant", label: "MERCHANT", types: ["merchant"] },
  { id: "fishing", label: "FISHING", types: ["fishing"] },
  { id: "tourist", label: "TOURIST", types: ["cruise", "yacht"] },
  { id: "small", label: "JET SKI & SMALL CRAFT", types: ["pwc"] },
  { id: "sail", label: "SAIL", types: ["sail"] },
  { id: "usv", label: "AUTONOMOUS", types: ["usv"] },
];

function ShipyardPage() {
  const [cat, setCat] = useState("all");
  const [hull, setHull] = useState<Hull>(() => ARCHETYPES.find((h) => h.name === "Satoshi Galleon") ?? hullFromHeight(840000));
  const [mode, setMode] = useState<"blueprint" | "solid" | "sea">("solid");
  const [exploded, setExploded] = useState(false);
  const [seedInput, setSeedInput] = useState("840000");
  const [importText, setImportText] = useState("");
  const hs = useMemo(() => hydrostatics(hull), [hull]);
  const json = useMemo(() => JSON.stringify(blueprintJson(hull), null, 2), [hull]);
  const set = (patch: Partial<Hull>) => setHull((h) => normalizeHull({ ...h, ...patch, seed: "name" in patch ? h.seed : patch.seed ?? null }));
  const rating = RATING[hs.rating] ?? { label: "ESTIMATE UNAVAILABLE", tone: "text-muted-foreground" };
  const usv = normalizeUsvConfig(hull.usv);

  const seed = () => {
    const h = Number(seedInput.replace(/[,\s]/g, ""));
    if (!Number.isInteger(h) || h < 0) { toast.error("Enter a whole block height, e.g. 840000"); return; }
    setHull(hullFromHeight(h));
  };
  const copy = async () => { await navigator.clipboard.writeText(json); toast.success("Blueprint copied"); };
  const download = () => {
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `${hull.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "vessel"}.bw-vessel-1.json`;
    a.click(); URL.revokeObjectURL(url);
  };
  const doImport = () => {
    const h = parseBlueprint(importText);
    if (!h) { toast.error("That isn't a BW-VESSEL-1 blueprint"); return; }
    setHull(h); setImportText(""); toast.success(`Loaded ${h.name}`);
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-10 @container">
      <header className="space-y-2">
        <p className="font-mono text-xs tracking-[0.3em] text-accent">ORDINAL SHIPYARD · BW-VESSEL-1</p>
        <h1 className="font-display text-3xl font-semibold md:text-4xl">Vessel Blueprint Studio</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Shape a hull, read its displacement and stability estimates, and export a blueprint. Figures are
          preliminary-design approximations, not a certified stability calculation. Blueprints live in your browser until you export them.
        </p>
      </header>

      <section className="space-y-2">
        <p className="font-mono text-[10px] tracking-widest text-muted-foreground">HANGAR · ARCHETYPES</p>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Vessel categories">
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" onClick={() => setCat(c.id)} aria-pressed={cat === c.id}
              className={`border px-2 py-1 font-mono text-[10px] tracking-widest ${cat === c.id ? "border-accent bg-accent text-accent-foreground" : "border-border text-muted-foreground hover:text-foreground"}`}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {ARCHETYPES.filter((a) => {
            const c = CATEGORIES.find((x) => x.id === cat);
            if (!c || c.types.length === 0) return true;
            return c.types.includes(a.type ?? "generic") || (cat === "small" && a.loa < 15);
          }).map((a) => (
            <button key={a.name} type="button" onClick={() => setHull(a)}
              className={`border px-3 py-1.5 font-mono text-xs ${hull.name === a.name ? "border-primary text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>
              {a.name} <span className="opacity-60">· {TYPE_LABEL[a.type ?? "generic"]}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-4 @min-[60rem]:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="relative h-[460px] overflow-hidden border border-border bg-card/40" data-testid="drydock">
          <ClientOnly fallback={null}>
            <Suspense fallback={<p className="p-4 font-mono text-xs text-muted-foreground">Flooding the drydock…</p>}>
              <ShipyardDrydock hull={hull} mode={mode} exploded={exploded} />
            </Suspense>
          </ClientOnly>
          <div className="absolute left-3 right-3 top-3 flex flex-wrap gap-1">
            {(["solid", "sea", "blueprint"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m}
                className={`border px-2 py-1 font-mono text-[10px] tracking-widest backdrop-blur-sm ${mode === m ? "border-accent bg-accent text-accent-foreground" : "border-border bg-background/70 text-muted-foreground"}`}>
                {m === "sea" ? "SEA TRIAL" : m.toUpperCase()}
              </button>
            ))}
          </div>
          {hull.type === "usv" && <div className="absolute bottom-3 right-3 flex gap-1" role="group" aria-label="Module inspection">
            <Button size="sm" variant={exploded && mode !== "sea" ? "outline" : "default"} aria-pressed={!exploded || mode === "sea"} onClick={() => setExploded(false)}>Assembled</Button>
            <Button size="sm" variant={exploded && mode !== "sea" ? "default" : "outline"} aria-pressed={exploded && mode !== "sea"} disabled={mode === "sea"} onClick={() => setExploded(true)}>Exploded</Button>
          </div>}
        </div>

        <aside className="space-y-3 border border-border bg-card/40 p-4 backdrop-blur-sm" data-testid="vessel-specs">
          <p className="font-mono text-[10px] tracking-widest text-muted-foreground">VESSEL SPECS · VESSEL.JS HYDROSTATICS</p>
          <p className={`font-mono text-sm ${rating.tone}`}>{rating.label}</p>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 font-mono text-xs">
            <dt className="text-muted-foreground">Displacement</dt><dd className="text-right">{n(hs.displacement, 0)} t</dd>
            <dt className="text-muted-foreground">Displaced volume</dt><dd className="text-right">{n(hs.volume, 0)} m³</dd>
            <dt className="text-muted-foreground">Waterline length</dt><dd className="text-right">{n(hs.lwl, 1)} m</dd>
            <dt className="text-muted-foreground">Block coefficient</dt><dd className="text-right">{n(hs.cb, 3)}</dd>
            <dt className="text-muted-foreground">Wetted surface</dt><dd className="text-right">{n(hs.wetted, 0)} m²</dd>
            <dt className="text-muted-foreground">Waterplane area</dt><dd className="text-right">{n(hs.waterplaneArea, 0)} m²</dd>
            <dt className="text-muted-foreground">KB</dt><dd className="text-right">{n(hs.kb, 2)} m</dd>
            <dt className="text-muted-foreground">BM</dt><dd className="text-right">{n(hs.bm, 2)} m</dd>
            <dt className="text-muted-foreground">KG</dt><dd className="text-right">{n(hs.kg, 2)} m</dd>
            <dt className="text-muted-foreground">GM (stability)</dt><dd className={`text-right ${rating.tone}`} data-testid="gm">{n(hs.gm, 2)} m</dd>
            <dt className="text-muted-foreground">Freeboard</dt><dd className="text-right">{n(hs.freeboard, 2)} m</dd>
          </dl>
          <p className="text-[11px] leading-snug text-muted-foreground">The hull lines are a generated offset table; Vessel.js integrates its volume, waterplane and centres at the design draft (seawater 1.025 t/m³). GM = KB + BM − KG; positive GM means the hull rights itself from small heels.</p>
        </aside>
      </div>

      {hull.type === "usv" && <section className="space-y-3 border-y border-border py-4" aria-label="USV module specification">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg">Modular autonomous research concept</h2>
          <span className="font-mono text-xs text-signal">3 SECTIONS · {PROPULSION[usv.propulsion].label.toUpperCase()}</span>
        </div>
        <dl className="grid gap-4 @min-[40rem]:grid-cols-3">
          {usvSectionLengths(hull).reverse().map((s) => <div key={s.id} className="min-w-0 space-y-1">
            <dt className="font-mono text-xs text-primary">{s.name}</dt>
            <dd className="font-mono text-sm">{n(s.length, 2)} m · {n((s.to - s.from) * 100, 0)}% LOA</dd>
            <dd className="text-sm text-muted-foreground">{s.id === "stern" ? `${PROPULSION[usv.propulsion].label} · battery access · emergency stop` : s.id === "bow" ? AUTONOMY[usv.autonomy].label : s.equipment}</dd>
          </div>)}
        </dl>
        <p className="text-xs text-muted-foreground">Concept section boundaries, not fabrication joints. Autonomy hardware is illustrative; no control software, payload mass model, structural validation, sealing tolerances or print-ready parts. Hydrostatics describe the assembled hull only.</p>
      </section>}

      {hull.type === "usv" && <UsvSystemsPanel hull={hull} hs={hs} onChange={(usv) => set({ usv })} />}

      <PerformancePanel hull={hull} hs={hs} />

      <div className="grid gap-4 @min-[60rem]:grid-cols-2">
        <section className="space-y-4 border border-border bg-card/40 p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <label className="min-w-0 space-y-1">
              <span className="font-mono text-[10px] tracking-widest text-muted-foreground">VESSEL NAME</span>
              <input value={hull.name} maxLength={64} onChange={(e) => set({ name: e.target.value })}
                className="w-full border border-border bg-background px-2 py-1.5 text-sm" />
            </label>
            <label className="space-y-1">
              <span className="font-mono text-[10px] tracking-widest text-muted-foreground">KEEL</span>
              <select value={hull.keel} onChange={(e) => set({ keel: e.target.value as KeelForm })}
                className="block border border-border bg-background px-2 py-1.5 text-sm">
                <option value="flat">Flat</option><option value="vee">Vee</option><option value="bulb">Bulbous bow</option>
              </select>
            </label>
            <label className="col-span-2 space-y-1">
              <span className="font-mono text-[10px] tracking-widest text-muted-foreground">VESSEL ROLE · DECK EQUIPMENT</span>
              <select value={hull.type ?? "generic"} onChange={(e) => set({ type: e.target.value as VesselType })}
                className="block w-full border border-border bg-background px-2 py-1.5 text-sm">
                {VESSEL_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
              </select>
            </label>
          </div>
          {SLIDERS.map((s) => (
            <label key={s.key} className="block space-y-1">
              <span className="flex justify-between font-mono text-xs">
                <span className="text-muted-foreground">{s.label}</span>
                <span>{n(hull[s.key], s.d)}{s.unit && ` ${s.unit}`}</span>
              </span>
              <input type="range" aria-label={s.label} min={LIMITS[s.key][0]} max={LIMITS[s.key][1]} step={s.step} value={hull[s.key]}
                onChange={(e) => set({ [s.key]: Number(e.target.value) } as Partial<Hull>)} className="w-full accent-primary" />
            </label>
          ))}
          <div className="space-y-1 border-t border-border pt-3">
            <span className="font-mono text-[10px] tracking-widest text-muted-foreground">SEED FROM BLOCK HEIGHT</span>
            <div className="flex gap-2">
              <input value={seedInput} onChange={(e) => setSeedInput(e.target.value)} inputMode="numeric" aria-label="Block height"
                className="min-w-0 flex-1 border border-border bg-background px-2 py-1.5 font-mono text-sm" />
              <button type="button" onClick={seed} className="inline-flex items-center gap-1 border border-primary px-3 font-mono text-xs text-primary">
                <Shuffle className="h-3.5 w-3.5" /> SEED HULL
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground">The same height always gives the same hull. It's derived from the height number only, not from block data.</p>
          </div>
        </section>

        <section className="space-y-3 border border-border bg-card/40 p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <p className="flex min-w-0 items-center gap-2 font-mono text-[10px] tracking-widest text-muted-foreground"><Anchor className="h-3.5 w-3.5 shrink-0" /> BLUEPRINT · BW-VESSEL-1</p>
            <div className="flex gap-1">
              <button type="button" onClick={copy} className="inline-flex items-center gap-1 border border-border px-2 py-1 font-mono text-[10px]"><Copy className="h-3 w-3" /> COPY</button>
              <button type="button" onClick={download} className="inline-flex items-center gap-1 border border-primary px-2 py-1 font-mono text-[10px] text-primary"><Download className="h-3 w-3" /> DOWNLOAD</button>
            </div>
          </div>
          <pre className="max-h-80 overflow-auto border border-border bg-background/70 p-3 font-mono text-[11px] leading-relaxed text-accent" data-testid="blueprint-json">{json}</pre>
          <div className="space-y-1">
            <span className="font-mono text-[10px] tracking-widest text-muted-foreground">LOAD A BLUEPRINT</span>
            <textarea value={importText} onChange={(e) => setImportText(e.target.value)} rows={3} aria-label="Paste blueprint JSON"
              placeholder='Paste BW-VESSEL-1 JSON {"p":"bw-vessel-1", …}' className="w-full border border-border bg-background p-2 font-mono text-[11px]" />
            <button type="button" onClick={doImport} disabled={!importText.trim()} className="inline-flex items-center gap-1 border border-border px-2 py-1 font-mono text-[10px] disabled:opacity-40"><Upload className="h-3 w-3" /> LOAD</button>
          </div>
          <div className="space-y-1 border-t border-border pt-3">
            <span className="font-mono text-[10px] tracking-widest text-muted-foreground">INSCRIBE ON BITCOIN</span>
            <BlueprintInscribe json={json} name={hull.name} />
          </div>
        </section>
      </div>
    </main>
  );
}
