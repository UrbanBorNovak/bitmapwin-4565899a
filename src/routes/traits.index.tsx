import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ALL_OFFICIAL_TRAITS, filterOfficialTraits, TRAIT_GROUPS, type TraitIndexStatus } from "@/lib/traits";

export const Route = createFileRoute("/traits/")({
  head: () => ({ meta: [
    { title: "BITMAP Archaeology & Official Traits — BITMAPWIN" },
    { name: "description", content: "Excavate official Bitmap traits through verified chain facts, indexed inscriptions and community-nominated field records." },
    { property: "og:title", content: "BITMAP Archaeology & Official Traits — BITMAPWIN" },
    { property: "og:description", content: "Excavate official Bitmap traits through verified chain facts, indexed inscriptions and community-nominated field records." },
    { property: "og:type", content: "website" }, { property: "og:url", content: "https://bitmapwin.app/traits" },
    { name: "twitter:card", content: "summary" },
  ], links: [{ rel: "canonical", href: "https://bitmapwin.app/traits" }] }),
  component: TraitsIndex,
});

function TraitsIndex() {
  const [status, setStatus] = useState<TraitIndexStatus>("all");
  const [category, setCategory] = useState("all");
  const supported = ALL_OFFICIAL_TRAITS.filter((trait) => trait.supported).length;
  const visible = filterOfficialTraits(status, category);
  const resetFilters = () => { setStatus("all"); setCategory("all"); };
  return (
    <main className="mx-auto max-w-[1400px] px-4 py-12 md:px-8">
      <Link to="/collections" className="label hover:text-bitcoin">← COLLECTIONS</Link>
      <header className="mt-6 border-l-2 border-bitcoin pl-5">
        <p className="label text-signal">BITMAP ARCHAEOLOGY · BITMAP.COMMUNITY BLOCKTRIBUTES</p>
        <h1 className="display mt-2 text-3xl md:text-5xl">OFFICIAL TRAIT INDEX</h1>
        <p className="mt-3 max-w-3xl font-mono text-xs leading-relaxed text-muted-foreground">
          Every definition in the official glossary. {supported} traits are supported by block height or indexed chain data; pending traits remain visible without invented matches.
        </p>
      </header>

      <section className="mt-8 grid border border-border bg-card md:grid-cols-3">
        <div className="p-5 md:col-span-2 md:p-6">
          <p className="label text-bitcoin">READ THE BLOCK AS AN ARTIFACT</p>
          <p className="mt-3 max-w-3xl font-mono text-xs leading-relaxed text-muted-foreground">
            BITMAP Archaeology connects a block's verifiable Bitcoin record, its first valid BITMAP inscription and its ownership provenance with attributed community field notes. Nominate discoveries inside any trait; three accepted records can be featured per category.
          </p>
        </div>
        <div className="border-t border-border p-5 md:border-l md:border-t-0 md:p-6">
          <p className="label text-signal">CHAIN VERIFIED</p>
          <p className="mt-2 font-mono text-[10px] text-muted-foreground">DETERMINISTIC BLOCK, INSCRIPTION OR INDEX FACT</p>
          <p className="label mt-4 text-bitcoin">COMMUNITY FIELD NOTE</p>
          <p className="mt-2 font-mono text-[10px] text-muted-foreground">ATTRIBUTED INTERPRETATION · NEVER A VALUE CLAIM</p>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/traits/ranks" className="btn-term-ghost">TRAIT RANK LADDER →</Link>
        <Link to="/archaeology" className="btn-term-ghost">ARCHAEOLOGY FACTS →</Link>
        <a href="https://docs.bitmap.community/bitmap.community/trait-definitions" target="_blank" rel="noreferrer" className="btn-term-ghost">OFFICIAL SOURCE ↗</a>
      </div>

      <div className="mt-8 flex flex-wrap items-end gap-4 border-y-2 border-border py-5">
        <div className="min-w-0 flex-1">
          <p id="trait-status-label" className="label mb-2">STATUS</p>
          <div role="group" aria-labelledby="trait-status-label" className="flex flex-wrap gap-2">
            {(["all", "indexed", "pending"] as const).map((value) => (
              <Button key={value} variant={status === value ? "terminal" : "terminalGhost"} aria-pressed={status === value} onClick={() => setStatus(value)} className="min-h-11 px-3">
                {value === "all" ? "ALL" : value.toUpperCase()} · {filterOfficialTraits(value, category).length}
              </Button>
            ))}
          </div>
        </div>
        <div className="w-full sm:w-auto sm:min-w-56">
          <label htmlFor="trait-category" className="label mb-2 block">CATEGORY</label>
          <select id="trait-category" value={category} onChange={(event) => setCategory(event.target.value)} className="min-h-11 w-full max-w-full border-2 border-border bg-background px-3 font-mono text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <option value="all">ALL CATEGORIES</option>
            {TRAIT_GROUPS.map((group) => <option key={group.id} value={group.id}>{group.label}</option>)}
          </select>
        </div>
        <Button variant="terminalGhost" size="icon" className="h-11 w-11 shrink-0" aria-label="Reset trait filters" title="Reset trait filters" disabled={status === "all" && category === "all"} onClick={resetFilters}><RotateCcw /></Button>
      </div>
      <p role="status" aria-live="polite" className="label mt-4 text-muted-foreground">{visible.length} OF {ALL_OFFICIAL_TRAITS.length} TRAITS</p>

      {visible.length === 0 ? <div className="mt-6 border-2 border-dashed border-border py-8 text-center">
        <h2 className="display text-xl">NO MATCHING TRAITS</h2>
        <Button variant="terminalGhost" className="mt-4 min-h-11" onClick={resetFilters}><RotateCcw />CLEAR FILTERS</Button>
      </div> : null}
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((trait) => (
          <article key={trait.id} className={`border bg-card p-5 ${trait.supported ? "border-bitcoin/70" : "border-border"}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[9px] text-muted-foreground">{trait.sourceKey}</p>
                <h2 className="display mt-1 text-lg">{trait.label}</h2>
              </div>
              <span className={`label shrink-0 ${trait.supported ? "text-bitcoin" : "text-muted-foreground"}`}>
                {trait.supported ? "INDEXED" : "PENDING"}
              </span>
            </div>
            <p className="mt-4 min-h-10 font-mono text-[11px] leading-relaxed text-muted-foreground">{trait.description}</p>
            <div className="mt-4 border-t border-border pt-3">
              <p className="label">MARKETPLACE USE</p>
              <p className="mt-1 font-mono text-[10px] leading-relaxed text-muted-foreground">{trait.marketplaceUse}</p>
            </div>
            <Link to="/traits/$trait" params={{ trait: trait.id }} className="btn-term-ghost mt-4 inline-flex">{trait.supported ? "VIEW INSCRIPTIONS →" : "VIEW DEFINITION →"}</Link>
          </article>
        ))}
      </div>
    </main>
  );
}