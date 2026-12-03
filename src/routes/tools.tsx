import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AgentKit } from "@/components/bot/AgentKit";
import { Button } from "@/components/ui/button";
import { ArrowRight, ExternalLink, Search, X, Boxes, Film, Pickaxe, ScanLine, ShoppingCart, Code2, LayoutGrid, type LucideIcon } from "lucide-react";

type Cost = "free" | "onchain" | "setup";
type Cat = "create" | "media" | "trade" | "data" | "mine" | "dev";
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
  { to: "/labs/l2-bridge", name: "L2 Client Bridge", cost: "setup", badge: "LOCAL FILES · SETUP", cat: "dev",
    hook: "Preview your own Lineage II files and connect to your local server bridges.",
    specs: ["assets stay in your browser", "local server required for login", "wallet-signed registration requires a configured bridge"] },
  { to: "/shord", name: "SHORD Shielded Vault", cost: "setup", badge: "EXPERIMENTAL · PRIVACY", cat: "dev",
    hook: "Inspect device-key shielded notes and the experimental SHORD tooling.",
    specs: ["device-held keys", "own-pool trust model", "not an external-pool compatibility claim"] },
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
  const [cost, setCost] = useState<"all" | Cost>("all");
  const [cat, setCat] = useState<"all" | Cat>("all");
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return TOOLS.filter((t) =>
      (cost === "all" || t.cost === cost) && (cat === "all" || t.cat === cat) &&
      (!s || [t.name, t.hook, t.badge, ...t.specs].join(" ").toLowerCase().includes(s)));
  }, [cost, cat, q]);
  const chip = (on: boolean) =>
    `h-auto min-h-9 whitespace-normal text-left ${on ? "border-signal bg-signal/10 text-signal" : "border-border text-muted-foreground hover:border-signal hover:text-signal"}`;

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 pb-28 @container">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 font-mono text-xs text-muted-foreground">
        <Button asChild variant="link" size="sm" className="h-auto p-0 text-xs text-muted-foreground"><Link to="/">BitmapWin</Link></Button>
        <span aria-hidden="true">/</span><span aria-current="page">BITMAP tools</span>
      </nav>
      <p className="font-mono text-xs tracking-widest text-signal">TOOLS // DIRECTORY</p>
      <h1 className="mt-2 font-display text-3xl font-bold md:text-4xl">BITMAP tools & Ordinals utilities</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Tools for Bitcoin BITMAP holders: explore verified block traits, inspect land and inscription data,
        build voxel worlds, monitor mining workers and create experiences with the BITMAPWIN SDK.
        Browse free previews alongside wallet-connected tools and on-chain actions with fees.
      </p>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Tool categories">
        {CATS.map((c) => {
          const Icon = c.icon;
          const count = TOOLS.filter((t) => (c.id === "all" || t.cat === c.id) && (cost === "all" || t.cost === cost)).length;
          return <Button variant="outline" size="sm" key={c.id} aria-pressed={cat === c.id} className={chip(cat === c.id)} onClick={() => setCat(c.id)}>
            <Icon />{c.label}<span className="text-muted-foreground">{count}</span>
          </Button>;
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Tool access">
        {([ ["all", "Any access"], ["free", "Free to explore"], ["onchain", "On-chain / fees"], ["setup", "Wallet / setup"] ] as const).map(([id, label]) => (
          <Button key={id} variant="outline" size="sm" aria-pressed={cost === id} className={chip(cost === id)} onClick={() => setCost(id)}>{label}</Button>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3 border border-border bg-card px-3 focus-within:border-signal">
      <Search className="size-4 shrink-0 text-signal" aria-hidden="true" />
      <input aria-label="Search tools" type="search"
        value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tools… e.g. video, voxel, alerts"
        className="min-w-0 flex-1 bg-transparent py-3 font-mono text-sm outline-none"
      />
      {q && <Button variant="ghost" size="icon" aria-label="Clear search" onClick={() => setQ("")}><X /></Button>}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p role="status" aria-live="polite" className="font-mono text-xs text-muted-foreground">{list.length.toLocaleString("en-US")} / {TOOLS.length.toLocaleString("en-US")} tools</p>
        {(cat !== "all" || cost !== "all" || q) && <Button variant="ghost" size="sm" onClick={() => {setCat("all"); setCost("all"); setQ("");}}><X />Reset filters</Button>}
      </div>

      <div className="mt-5 grid gap-4 @min-[36rem]:grid-cols-2 @min-[60rem]:grid-cols-3">
        {list.map((t) => (
          <article key={t.to + t.name} className="flex min-w-0 flex-col border border-border bg-card/60 p-5 backdrop-blur-sm transition-colors hover:border-signal/50">
            <p className="mb-3 font-mono text-[10px] text-signal">{CATS.find((c) => c.id === t.cat)?.label.toUpperCase()}</p>
            <div className="flex flex-col items-start gap-2">
              <h2 className="font-display text-lg font-semibold">{t.name}</h2>
              <span className={`max-w-full border px-2 py-1 font-mono text-[10px] ${t.cost === "free" ? "border-signal/50 text-signal" : t.cost === "onchain" ? "border-bitcoin/50 text-bitcoin" : "border-border text-muted-foreground"}`}>
                {t.badge}
              </span>
            </div>
            <p className="mt-3 text-sm leading-normal text-muted-foreground">{t.hook}</p>
            <p className="mt-3 font-mono text-xs leading-relaxed text-foreground/80">{t.specs.join(" · ")}</p>
            <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">
              {t.href ? (
                <Button asChild variant="outline" size="sm" className="h-auto min-h-8 max-w-full whitespace-normal text-left"><a href={t.href} target="_blank" rel="noopener noreferrer" aria-label={`Open ${t.name} (external site)`}>Open {t.name}<ExternalLink className="shrink-0" /></a></Button>
              ) : (
                <Button asChild variant="outline" size="sm" className="h-auto min-h-8 max-w-full whitespace-normal text-left"><Link to={t.to} aria-label={`Open ${t.name}`}>Open {t.name}<ArrowRight className="shrink-0" /></Link></Button>
              )}
              {t.next && (
                <Button asChild variant="link" size="sm" className="h-auto max-w-full whitespace-normal p-0 text-left normal-case"><Link to={t.next.to}>
                  then: {t.next.label} ↗
                </Link></Button>
              )}
            </div>
          </article>
        ))}
        {list.length === 0 && <p className="col-span-full py-8 text-muted-foreground">No tools match these filters.</p>}
      </div>
      <div className="mt-8"><AgentKit /></div>
    </main>
  );
}
