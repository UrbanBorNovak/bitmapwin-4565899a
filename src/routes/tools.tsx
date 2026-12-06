import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AgentKit } from "@/components/bot/AgentKit";
import { Button } from "@/components/ui/button";
import { ArrowRight, ExternalLink, Search, X, Boxes, Film, Pickaxe, ScanLine, ShoppingCart, Code2, LayoutGrid, PanelLeftClose, PanelLeftOpen, FlaskConical, type LucideIcon } from "lucide-react";

import { MaturityBadge, MaturityFilters } from "@/components/navigation/Maturity";
import { matchesMaturity, maturityCounts, type MaturityFilter } from "@/lib/site-maturity";

type Cost = "free" | "onchain" | "setup";
type Cat = "create" | "media" | "trade" | "data" | "mine" | "dev" | "labs";
type Tool = {
  to: string;
  name: string;
  cost: Cost;
  badge: string;
  cat: Cat;
  hook: string;
  specs: string[];
  next?: { to: string; label: string };
  href?: string;
};

const TOOLS: Tool[] = [
  { to: "/mining", name: "Mining Monitor", cost: "free", badge: "FREE · POOL DATA", cat: "mine",
    hook: "Check unMineable worker status, hashrates, referral workers and recent payouts.",
    specs: ["refreshes every minute", "pool-reported, not chain proof", "no wallet needed"] },
  { to: "/matter", name: "Matter Engine", cost: "free", badge: "FREE · BW-MATTER-1", cat: "data",
    hook: "Read a block's element and phase alongside its LiveOCI BITMAP and Guardian.",
    specs: ["element from block height", "phase from transactions per KB", "separate from Guardian DNA"] },
  { to: "/valuation", name: "Land Valuation", cost: "free", badge: "FREE · CHAIN SCORE", cat: "data",
    hook: "Audit a BITMAP's claim, block hash, holders and sat history using live recursive chain data.",
    specs: ["BVI-4 scoring", "claim verification", "audit JSON", "not a price guarantee"] },
  { to: "/world-stats", name: "World Stats", cost: "free", badge: "FREE · APP ECONOMY", cat: "mine",
    hook: "Track Oasis BIT circulation, ore output, trading activity and builds.",
    specs: ["daily activity charts", "in-world mining", "off-chain BIT, not BTC mining"] },
  { to: "/shipyard", name: "Ordinal Shipyard", cost: "free", badge: "FREE · BW-VESSEL-1", cat: "create",
    hook: "Design a vessel hull in 3D, read displacement and stability estimates, and export a blueprint.",
    specs: ["parametric hull + blueprint view", "seed from any block height", "estimates, not certified"] },
  { to: "/guardian-studio", name: "Guardian Studio", cost: "free", badge: "FREE · 3D PREVIEW", cat: "create",
    hook: "Inspect a block-derived Guardian with studio lighting and orbit controls.",
    specs: ["shared on-chain voxel blueprint", "no wallet needed", "preview only"],
    next: { to: "/mint", label: "Summon a Guardian" } },
  { to: "/my-land", name: "My Land", cost: "setup", badge: "WALLET · MANAGEMENT", cat: "trade",
    hook: "View the BITMAPs held by your wallet and open their territory and management tools.",
    specs: ["wallet connection", "live ownership checks", "land directory"] },
  { to: "/bulk", name: "Bulk Terminal", cost: "onchain", badge: "WALLET · BTC", cat: "trade",
    hook: "Plan marketplace sweeps by budget and price, or list held BITMAPs in batches.",
    specs: ["cheapest-first planning", "wallet-signed batches", "bulk buying and listing"] },
  { to: "/barter", name: "Barter", cost: "onchain", badge: "WALLET · SWAPS", cat: "trade",
    hook: "Propose peer-to-peer asset exchanges and negotiate counter-offers.",
    specs: ["wallet-signed exchanges", "counter-offers", "transaction fees apply"] },
  { to: "/dev-tools", name: "Developer Tools", cost: "free", badge: "FREE · DEVELOPER HUB", cat: "dev",
    hook: "Open the SDK, package builders, model registry and public API tools.",
    specs: ["Extender tooling", "package previews", "MCP connection details"],
    next: { to: "/docs/agents", label: "Agent protocol" } },
  { to: "/docs/agents", name: "MCP Agent Protocol", cost: "free", badge: "FREE · DOCS & SCHEMA", cat: "dev",
    hook: "Connect external agents to public BITMAP reads and the holder's build proposal queue.",
    specs: ["bitmapwin.agent/1 schema", "proposals require sign-in", "no cross-account writes"] },
  { to: "/sdk", name: "BITMAPWIN SDK", cost: "free", badge: "FREE · SDK CONTRACT", cat: "dev",
    hook: "Read the interface for building experiences on Bitcoin-native land.",
    specs: ["SDK reference", "Extender examples", "land-aware experiences"],
    next: { to: "/sdk-playground", label: "Run code" } },
  { to: "/sdk-playground", name: "SDK Playground", cost: "free", badge: "FREE · RUN CODE", cat: "dev",
    hook: "Write and run Extender code in a live preview before publishing it.",
    specs: ["browser code editor", "BITMAP context", "preview without inscribing"] },
  { to: "/labs/l2-bridge", name: "L2 Client Bridge", cost: "setup", badge: "LOCAL FILES · SETUP", cat: "labs",
    hook: "Preview your own Lineage II files and connect to your local server bridges.",
    specs: ["assets stay in your browser", "local server required for login", "wallet-signed registration requires a configured bridge"] },
  { to: "/shord", name: "SHORD Shielded Vault", cost: "setup", badge: "EXPERIMENTAL · PRIVACY", cat: "labs",
    hook: "Inspect device-key shielded notes and the experimental SHORD tooling.",
    specs: ["device-held keys", "own-pool trust model", "not an external-pool compatibility claim"] },
  { to: "/soft-stake", name: "Soft-stake Pilot", cost: "setup", badge: "TESTNET · PILOT", cat: "labs",
    hook: "Try hold-time staking weights boosted only by proofs the server reads from Bitcoin.",
    specs: ["testnet only", "×1 / ×2 / ×3 boost tiers", "no mainnet rewards"] },
  { to: "/bounties", name: "Builder Bounties", cost: "setup", badge: "TESTNET · STACKS", cat: "labs",
    hook: "Post and claim builder bounties through wallet-signed testnet transactions.",
    specs: ["testnet contracts", "live transaction status", "no mainnet funds"] },
  { to: "/toon", name: "Toon Studio", cost: "free", badge: "FREE · EXPORT FOR X", cat: "media",
    hook: "Turn your Guardians and voxel builds into animated cartoon episodes with dialogue, sound and camera cuts.",
    specs: ["3D scenes on real BITMAPs", "speaker close-ups & transitions", "1280×720 video export", "saved series & casts"],
    next: { to: "/mint", label: "Summon your Guardian" } },
  { to: "/tiny-studio", name: "Tiny Studio", cost: "free", badge: "FREE · DOWNLOAD ONLY", cat: "create",
    hook: "Model voxels in your browser, generate land from block data, walk it and download the build.",
    specs: ["64³ and XL 128³ canvas", "block-derived terrain styles", "BWVX download", "no wallet needed"],
    next: { to: "/forge", label: "Inscribe it in Land Forge" } },
  { to: "/store-kit", name: "Tiny Store Kit", cost: "free", badge: "FREE · ONE FILE", cat: "trade",
    hook: "Design a self-contained shop page with live preview and download it as a single file.",
    specs: ["one-file download", "shareable settings links", "Nostr listings", "wallet checkout in the page"],
    next: { to: "/extend", label: "Put it on your land" } },
  { to: "/co-forge", name: "Co-Forge", cost: "free", badge: "FREE · COLLABORATIVE", cat: "create",
    hook: "Build one assembly together with friends in a shared room, with owner approvals.",
    specs: ["room-code invites", "up to 32 pieces", "owner-only controls", "relay keeps rooms 7 days"],
    next: { to: "/forge", label: "Inscribe the assembly" } },
  { to: "/clips", name: "BITMAP Clips", cost: "free", badge: "FREE · BY @BITLODO", cat: "media",
    hook: "Turn a BITMAP into a short retro 3D video clip.",
    specs: ["original @bitlodo studio", "pixel fonts", "runs in your browser"] },
  { to: "https://bitmap.center", href: "https://bitmap.center", name: "bitmap.center", cost: "free", badge: "COMMUNITY · BY @SIX0BITMAP", cat: "create",
    hook: "The arena, the market and the ghost mint for BITMAPs, built around 114588.bitmap.",
    specs: ["Arena mint battles", "Table of Olympus (114588)", "holder index, chat & ghost mints", "external site"] },
  { to: "/avatars", name: "Avatar Studio", cost: "free", badge: "FREE · ON-CHAIN · BY URBAN", cat: "media",
    hook: "Preview BITMAP Pixels avatars as faces and animated 3D rigs, then wear one or make it your profile picture.",
    specs: ["on-chain showcase viewer", "4,320 avatars", "wear in the Oasis", "set your profile picture"],
    next: { to: "/character", label: "Finish your character" } },
  { to: "https://bitmap22.github.io/my-ordinal-portal/", href: "https://bitmap22.github.io/my-ordinal-portal/", name: "Ordinal Portal", cost: "free", badge: "COMMUNITY · BY @BITMAP22", cat: "create",
    hook: "A library of on-chain games, tools and worlds: Block Cube, Block Dive, Bitcoin Miner, Parcel Globe and more.",
    specs: ["13+ inscribed games", "20+ creative tools", "Block Cube by its maker", "external site"] },
  { to: "/bot", name: "Listing Watch Bot", cost: "free", badge: "FREE · ALERTS", cat: "trade",
    hook: "Watch the market with your own rules and get alerted when a matching BITMAP lists.",
    specs: ["rule presets", "checks every 30s", "JSON export", "never buys or signs"],
    next: { to: "/marketplace", label: "Open the market" } },
  { to: "/traits", name: "Trait Scout", cost: "free", badge: "FREE · CHAIN DATA", cat: "data",
    hook: "Browse official BITMAP traits backed only by proven block facts.",
    specs: ["Bitmap.Community trait definitions", "verified holders", "block history notes"] },
  { to: "/stream", name: "World Stream", cost: "free", badge: "FREE · LIVE", cat: "data",
    hook: "Watch verified BITMAP history play back as a live radar of events.",
    specs: ["100–1,000 event density", "filters & scrubber", "sound cues", "no sign-in"] },
  { to: "/forge", name: "Land Forge", cost: "onchain", badge: "ON-CHAIN · SATS", cat: "create",
    hook: "Build on your BITMAP and inscribe it onto the BITMAP's own sat, paying reused-piece makers in the same transaction.",
    specs: ["4 bytes per block", "maker tributes ≥546 sats", "max 8 tribute outputs", "share a provenance card"] },
  { to: "/mint", name: "Guardian Summon", cost: "onchain", badge: "ON-CHAIN · ONE PER BLOCK", cat: "create",
    hook: "Summon the one Guardian born from your block's DNA.",
    specs: ["one per block", "design derived from block data", "same look everywhere"],
    next: { to: "/toon", label: "Cast it in a cartoon" } },
  { to: "/breed", name: "Breeding Lab", cost: "onchain", badge: "ON-CHAIN · PEDIGREE", cat: "create",
    hook: "Pair two inscribed Guardians and inscribe their pet with both parents on record.",
    specs: ["parents must be inscribed", "anyone can re-check pedigree", "DNA helix reveal"] },
  { to: "/extend", name: "Host & Earn", cost: "onchain", badge: "ON-CHAIN · BIT REWARDS", cat: "create",
    hook: "Put an experience on a BITMAP you hold and share in its daily visitor BIT.",
    specs: ["live holder check", "daily visitor rewards", "no hosting to manage"] },
  { to: "/marketplace", name: "BITMAP Market", cost: "onchain", badge: "ON-CHAIN · BTC", cat: "trade",
    hook: "Buy and sell BITMAPs peer to peer with fair-value price hints.",
    specs: ["90s checkout hold vs snipes", "EV−/EV/EV+ pricing", "BTC / sats / USD", "you sign in your wallet"] },
];

const CATS: { id: "all" | Cat; label: string; icon: LucideIcon }[] = [
  { id: "all", label: "All categories", icon: LayoutGrid },
  { id: "create", label: "Build & 3D", icon: Boxes },
  { id: "mine", label: "Mining & Economy", icon: Pickaxe },
  { id: "data", label: "Chain & Land", icon: ScanLine },
  { id: "trade", label: "Commerce & Alerts", icon: ShoppingCart },
  { id: "dev", label: "Dev & Protocols", icon: Code2 },
  { id: "media", label: "Media & Rigs", icon: Film },
  { id: "labs", label: "Labs & Experiments", icon: FlaskConical },
];

export const Route = createFileRoute("/tools")({
  head: () => {
    const title = "BITMAP Tools & Ordinals Utilities | BitmapWin";
    const description =
      "Find tools for Bitcoin BITMAP holders: explore Ordinals traits, check land data, build voxel worlds, monitor miners and use the BITMAPWIN SDK.";
    const url = "https://bitmapwin.app/tools";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [{
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              "@id": `${url}#directory`,
              url,
              name: title,
              description,
              inLanguage: "en",
              breadcrumb: { "@id": `${url}#breadcrumbs` },
              mainEntity: { "@id": `${url}#tools` },
            },
            {
              "@type": "ItemList",
              "@id": `${url}#tools`,
              name: "BITMAP tools directory",
              numberOfItems: TOOLS.length,
              itemListElement: TOOLS.map((tool, index) => ({
                "@type": "ListItem",
                position: index + 1,
                item: {
                  "@type": "WebPage",
                  name: tool.name,
                  description: tool.hook,
                  url: tool.href ?? `https://bitmapwin.app${tool.to}`,
                },
              })),
            },
            {
              "@type": "BreadcrumbList",
              "@id": `${url}#breadcrumbs`,
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "BitmapWin", item: "https://bitmapwin.app/" },
                { "@type": "ListItem", position: 2, name: "BITMAP tools", item: url },
              ],
            },
          ],
        }),
      }],
    };
  },
  component: ToolsPage,
});

function ToolsPage() {
  const [maturity, setMaturity] = useState<MaturityFilter>("all");
  const [cost, setCost] = useState<"all" | Cost>("all");
  const [cat, setCat] = useState<"all" | Cat>("all");
  const [q, setQ] = useState("");
  const [railOpen, setRailOpen] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return TOOLS.filter((t) =>
      (cost === "all" || t.cost === cost) && (cat === "all" || t.cat === cat) && matchesMaturity(t.to, maturity) &&
      (!s || [t.name, t.hook, t.badge, ...t.specs].join(" ").toLowerCase().includes(s)));
  }, [cost, cat, q, maturity]);
  const stageCandidates = TOOLS.filter((t) => (cost === "all" || t.cost === cost) && (cat === "all" || t.cat === cat) && (!q.trim() || [t.name, t.hook, t.badge, ...t.specs].join(" ").toLowerCase().includes(q.trim().toLowerCase())));
  const filtered = maturity !== "all" || cat !== "all" || cost !== "all" || !!q;
  const railItem = (on: boolean) =>
    `tk-rail-item min-h-11 ${on ? "tk-rail-on" : ""}`;

  return (
    <main className="tk-hub @container mx-auto max-w-7xl px-4 py-8 pb-28">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 font-mono text-xs text-muted-foreground">
        <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs text-muted-foreground"><Link to="/">BitmapWin</Link></Button>
        <span aria-hidden="true">/</span><span aria-current="page">BITMAP tools</span>
      </nav>

      <header className="tk-card mb-6 p-5 md:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-mono text-xs tracking-widest text-signal">TOOLS // DIRECTORY</p>
          <span className="tk-chip tk-chip-signal"><span className="size-2 rounded-full bg-signal" aria-hidden="true" />Runs in your browser</span>
        </div>
        <h1 className="mt-3 font-display text-3xl font-bold md:text-4xl">BITMAP tools & Ordinals utilities</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Tools for Bitcoin BITMAP holders: explore verified block traits, inspect land and inscription data,
          build voxel worlds, monitor mining workers and create experiences with the BITMAPWIN SDK.
          Browse free previews alongside wallet-connected tools and on-chain actions with fees.
        </p>
      </header>

      <div className={`grid gap-6 ${railOpen ? "@min-[52rem]:grid-cols-[15rem_minmax(0,1fr)]" : ""}`}>
        {railOpen && (
          <aside aria-label="Tool categories" className="tk-card h-fit p-3 @min-[52rem]:sticky @min-[52rem]:top-20">
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="font-mono text-[10px] tracking-widest text-muted-foreground">CATEGORIES</p>
              <button type="button" className="tk-icon-btn" aria-label="Hide categories" onClick={() => setRailOpen(false)}><PanelLeftClose className="size-4" /></button>
            </div>
            <ul className="flex flex-col gap-1">
              {CATS.map((c) => {
                const Icon = c.icon;
                const count = TOOLS.filter((t) => (c.id === "all" || t.cat === c.id) && (cost === "all" || t.cost === cost) && matchesMaturity(t.to, maturity) && (!q.trim() || [t.name, t.hook, t.badge, ...t.specs].join(" ").toLowerCase().includes(q.trim().toLowerCase()))).length;
                return <li key={c.id}>
                  <button type="button" aria-pressed={cat === c.id} className={railItem(cat === c.id)} onClick={() => setCat(c.id)}>
                    <span className="tk-cat-icon" aria-hidden="true"><Icon className="size-3.5" /></span>
                    <span className="min-w-0 flex-1 truncate text-left">{c.label}</span>
                    <span className="font-mono text-[11px] font-bold opacity-70">{count}</span>
                  </button>
                </li>;
              })}
            </ul>
            <p className="mt-5 mb-2 px-1 font-mono text-[10px] tracking-widest text-muted-foreground">ACCESS</p>
            <div className="grid grid-cols-2 gap-1 @min-[52rem]:flex @min-[52rem]:flex-col" role="group" aria-label="Tool access">
              {([ ["all", "Any access"], ["free", "Free to explore"], ["onchain", "On-chain / fees"], ["setup", "Wallet / setup"] ] as const).map(([id, label]) => (
                <button type="button" key={id} aria-pressed={cost === id} className={railItem(cost === id)} onClick={() => setCost(id)}>
                  <span className="min-w-0 flex-1 truncate text-left">{label}</span>
                </button>
              ))}
            </div>
          </aside>
        )}

        <section className="min-w-0 @container">
          <div className="mb-4"><MaturityFilters value={maturity} onChange={setMaturity} counts={maturityCounts(stageCandidates)} label="Tool maturity" /></div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
            {!railOpen ? (
              <button type="button" className="tk-icon-btn tk-press h-11 w-11" aria-label="Show categories" onClick={() => setRailOpen(true)}><PanelLeftOpen className="size-4" /></button>
            ) : <span />}
            <label className="tk-field flex h-11 items-center gap-2 px-3">
              <Search className="size-4 shrink-0 text-signal" aria-hidden="true" />
              <input ref={searchRef} aria-label="Search tools" type="search"
                value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tools… e.g. video, voxel, alerts"
                className="min-w-0 flex-1 bg-transparent font-mono text-sm outline-hidden"
              />
              {q ? <button type="button" className="tk-icon-btn" aria-label="Clear search" onClick={() => setQ("")}><X className="size-4" /></button>
                : <span className="hidden shrink-0 items-center gap-1 @min-[30rem]:flex" aria-label="Press slash to search"><kbd className="tk-kbd">/</kbd></span>}
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p role="status" aria-live="polite" className="font-mono text-xs text-muted-foreground">{list.length.toLocaleString("en-US")} / {TOOLS.length.toLocaleString("en-US")} tools</p>
            {filtered && <Button variant="ghost" size="sm" onClick={() => {setCat("all"); setCost("all"); setQ(""); setMaturity("all");}}><X />Reset filters</Button>}
          </div>

          <div className="mt-4 grid gap-4 @min-[34rem]:grid-cols-2 @min-[58rem]:grid-cols-3">
            {list.map((t) => {
              const C = CATS.find((c) => c.id === t.cat);
              const Icon = C?.icon ?? LayoutGrid;
              return (
              <article key={t.to + t.name} className="tk-card tk-press flex min-w-0 flex-col p-4">
                <div className="flex items-center gap-2">
                  <span className="tk-cat-icon" aria-hidden="true"><Icon className="size-3.5" /></span>
                  <p className="min-w-0 truncate font-mono text-[10px] tracking-wider text-muted-foreground">{C?.label.toUpperCase()}</p>
                </div>
                <div className="mt-3 flex flex-wrap items-start justify-between gap-2"><h2 className="min-w-0 font-display text-lg font-semibold">{t.name}</h2><MaturityBadge to={t.to} /></div>
                <span className={`tk-chip mt-2 self-start ${t.cost === "free" ? "tk-chip-signal" : t.cost === "onchain" ? "tk-chip-bitcoin" : ""}`}>{t.badge}</span>
                <p className="mt-3 text-sm leading-normal text-muted-foreground">{t.hook}</p>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {t.specs.map((sp) => <li key={sp} className="tk-spec">{sp}</li>)}
                </ul>
                <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">
                  {t.href ? (
                    <a className="tk-btn tk-press" href={t.href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${t.name} (external site)`}>Open<ExternalLink className="size-3.5 shrink-0" /></a>
                  ) : (
                    <Link className="tk-btn tk-press" to={t.to} aria-label={`Open ${t.name}`}>Open<ArrowRight className="size-3.5 shrink-0" /></Link>
                  )}
                  {t.next && (
                    <Link to={t.next.to} className="font-mono text-xs text-signal hover:underline">then: {t.next.label} ↗</Link>
                  )}
                </div>
              </article>
            );})}
            {list.length === 0 && <p className="col-span-full py-8 text-muted-foreground">No tools match these filters.</p>}
          </div>
        </section>
      </div>
      <div className="mt-8"><AgentKit /></div>
    </main>
  );
}
