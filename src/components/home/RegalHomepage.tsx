import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Bitcoin, Boxes, Compass, Globe, Hammer, Search, Shield, RefreshCw, Pickaxe, Atom, ScanLine, Cable, Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import citadel from "@/assets/bitmap-citadel.jpg.asset.json";
import oasis from "@/assets/oasis-hero.jpg";
import guardians from "@/assets/mint-guardians.jpg";
import { parseOmnibar } from "@/components/home/OmnibarTerminal";
import { recentTradesQuery } from "@/lib/trade-store";
import { chainTipQuery } from "@/lib/block-props";
import { activeBuildersQuery, shortAddr } from "@/lib/forge-builders";

const pillars = [
  { label: "WORLD", name: "The Oasis", to: "/oasis", Icon: Globe },
  { label: "LAND", name: "Your territory", to: "/marketplace", Icon: Compass },
  { label: "EXPERIENCES", name: "Living worlds", to: "/experiences", Icon: Boxes },
  { label: "IDENTITY", name: "Your passport", to: "/passport", Icon: Shield },
  { label: "CREATION", name: "The Forge", to: "/forge", Icon: Hammer },
] as const;

const featuredUtilities = [
  { name: "Land Forge", to: "/forge", Icon: Hammer, label: "CREATE", access: "Inscribing costs sats", description: "Compose voxel structures and inscribe them onto your BITMAP’s own sat." },
  { name: "Mining Monitor", to: "/mining", Icon: Pickaxe, label: "MINING", access: "Free · Pool-reported data", description: "Follow unMineable workers, hashrates, community miners and recent payouts." },
  { name: "Matter Engine", to: "/matter", Icon: Atom, label: "DISCOVER", access: "Free · Block-derived reading", description: "Explore a Bitcoin block’s element and phase with the BW-MATTER-1 reading." },
  { name: "Land Valuation", to: "/valuation", Icon: ScanLine, label: "RESEARCH", access: "Free · Not a price guarantee", description: "Audit BITMAP claims, holders and sat history with a chain-based score." },
  { name: "L2 Client Bridge", to: "/labs/l2-bridge", Icon: Cable, label: "CONNECT", access: "Local files & server setup", description: "Preview your own Lineage II assets and connect to your local server bridges." },
  { name: "MCP Agent Protocol", to: "/docs/agents", Icon: Code2, label: "DEVELOP", access: "Free docs · Sign-in for proposals", description: "Connect external agents to public BITMAP data and your own build proposal queue." },
] as const;

export function RegalHomepage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [invalid, setInvalid] = useState(false);
  const tip = useQuery(chainTipQuery());
  const trades = useQuery({ ...recentTradesQuery(6), refetchInterval: 60_000 });
  const builders = useQuery(activeBuildersQuery);
  const refresh = () => { void tip.refetch(); void trades.refetch(); void builders.refetch(); };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const target = parseOmnibar(search);
    if (!target) { setInvalid(true); return; }
    setInvalid(false);
    if (target.kind === "block") void navigate({ to: "/bitmap/$block", params: { block: String(target.height) } });
    else if (target.kind === "address") void navigate({ to: "/profile/$address", params: { address: target.address } });
    else window.open(`https://ordinals.com/inscription/${target.id}`, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="regal-home pb-16">
      <section className="tk-hub border-b border-border bg-background" aria-labelledby="realm-title">
        <div className="regal-content grid gap-8 py-10 @container lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:py-14">
          <div className="min-w-0">
            <div className="flex flex-wrap gap-2">
              <span className="tk-chip tk-chip-signal">● RUNS IN YOUR BROWSER</span>
              <span className="tk-chip tk-chip-bitcoin">{tip.data ? `BLOCK ${tip.data.height.toLocaleString("en-US")}` : "BLOCK …"}</span>
            </div>
            <p className="mt-6 font-mono text-xs uppercase tracking-wider text-muted-foreground">Bitcoin-native worlds</p>
            <h1 id="realm-title" className="mt-2 font-display text-4xl font-bold leading-[1.05] text-foreground sm:text-5xl">
              EVERYTHING YOU NEED.<br />RIGHT ON <span className="inline-block border-2 border-foreground bg-bitcoin px-2 text-background">BITCOIN</span>
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">Own BITMAP land, step into the Oasis, build with the Land Forge and design vessels — ownership checked on Bitcoin.</p>
            <form className="tk-card mt-6 p-3" onSubmit={submit}>
              <div className="tk-field flex items-center">
                <Search className="ml-3 size-4 shrink-0 text-signal" aria-hidden="true" />
                <input aria-label="Search BITMAP, wallet or inscription" placeholder="Block, wallet address or inscription…" value={search} onChange={(e) => { setSearch(e.target.value); setInvalid(false); }} className="min-w-0 flex-1 !border-0 bg-transparent px-3 py-3 text-sm text-foreground !shadow-none outline-hidden placeholder:text-muted-foreground" />
                <button type="submit" className="tk-btn tk-press m-1 shrink-0" aria-label="Search">Explore<ArrowRight className="size-4" /></button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">{["BLOCK #", "WALLET", "INSCRIPTION", ".BITMAP"].map((t) => <span key={t} className="tk-spec">{t}</span>)}</div>
            </form>
            {invalid && <p role="alert" className="mt-2 text-sm text-foreground">Enter a block number, Bitcoin address or inscription ID.</p>}
            <div className="mt-6 grid grid-cols-3 gap-3">
              {[{ v: tip.data ? tip.data.height.toLocaleString("en-US") : "…", l: "LATEST BLOCK" }, { v: String(pillars.length), l: "PILLARS" }, { v: String(featuredUtilities.length), l: "FEATURED TOOLS" }].map(({ v, l }) => (
                <div key={l} className="tk-card min-w-0 p-3"><div className="truncate font-display text-xl font-bold text-foreground">{v}</div><div className="mt-1 font-mono text-[9px] tracking-wider text-muted-foreground">{l}</div></div>
              ))}
            </div>
          </div>
          <nav aria-label="Ecosystem pillars" className="grid min-w-0 content-start gap-3 sm:grid-cols-2">
            {pillars.map(({ label, name, to, Icon }) => (
              <Link key={label} to={to} className="tk-card tk-press group flex min-w-0 items-center gap-3 p-4">
                <span className="tk-cat-icon !size-9"><Icon className="size-4" /></span>
                <div className="min-w-0 flex-1"><span className="font-mono text-[10px] text-signal">{label}</span><p className="truncate font-display text-sm font-bold text-foreground">{name}</p></div>
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-bitcoin" />
              </Link>
            ))}
            <Link to="/oasis" className="tk-card tk-press flex min-w-0 items-center gap-3 border-bitcoin p-4 sm:col-span-1">
              <span className="tk-cat-icon !size-9 !text-bitcoin"><Globe className="size-4" /></span>
              <div className="min-w-0 flex-1"><span className="font-mono text-[10px] text-bitcoin">START HERE</span><p className="truncate font-display text-sm font-bold text-foreground">Enter the Oasis</p></div>
              <ArrowRight className="size-4 shrink-0 text-bitcoin" />
            </Link>
          </nav>
        </div>
      </section>

      <section className="border-b border-regal-line py-10" aria-labelledby="utilities-title">
        <div className="regal-content @container">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-5">
            <div className="min-w-0">
              <p className="text-[10px] font-mono uppercase text-regal-gold">The working toolkit</p>
              <h2 id="utilities-title" className="regal-title mt-2 text-3xl">Tools & utilities</h2>
            </div>
            <Button asChild variant="outline" className="regal-button regal-button-outline max-w-full px-5">
              <Link to="/tools">Explore all tools<ArrowUpRight /></Link>
            </Button>
          </div>
          <div className="grid grid-cols-1 gap-3 @min-[34rem]:grid-cols-2 @min-[58rem]:grid-cols-3">
            {featuredUtilities.map(({ name, to, Icon, label, access, description }) => (
              <article key={to} className="regal-glass regal-news-card flex min-w-0 flex-col rounded-sm p-5">
                <div className="flex items-center justify-between gap-3">
                  <Icon className="size-6 shrink-0 text-regal-gold" strokeWidth={1.4} aria-hidden="true" />
                  <span className="text-[10px] font-mono text-regal-muted">{label}</span>
                </div>
                <h3 className="regal-title mt-4 text-2xl">{name}</h3>
                <p className="mt-3 text-sm leading-normal text-regal-muted">{description}</p>
                <div className="mt-auto pt-5">
                  <p className="border-t border-regal-line pt-3 text-[10px] font-mono leading-normal text-regal-muted">{access}</p>
                  <Button asChild variant="ghost" className="mt-2 h-auto w-full justify-between gap-2 whitespace-normal px-0 py-2 text-left text-xs text-regal-gold hover:bg-transparent hover:text-regal-paper">
                    <Link to={to}><span>Open {name}</span><ArrowRight className="shrink-0" /></Link>
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="regal-content py-10" aria-labelledby="world-news">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div><p className="text-[10px] font-mono uppercase text-regal-gold">Beyond the block</p><h2 id="world-news" className="regal-title mt-2 text-3xl">From the realm</h2></div>
          <Link to="/builds" className="flex items-center gap-2 text-xs text-regal-gold hover:text-regal-paper">Community builds<ArrowUpRight className="size-4" /></Link>
        </div>
        <div className="regal-news-layout">
          <Link to="/oasis" className="regal-glass regal-news-card group">
            <img src={oasis} alt="The Oasis voxel landscape" className="regal-news-image" loading="lazy" />
            <div className="p-6"><p className="text-[10px] font-mono uppercase text-regal-gold">◇ World spotlight</p><h3 className="regal-title mt-3 text-3xl">A world worth stepping into.</h3><p className="mt-3 text-sm leading-relaxed text-regal-muted">Explore BITMAP districts, discover community creations and find your place in the Oasis.</p><span className="mt-5 inline-flex items-center gap-2 text-xs font-mono uppercase text-regal-gold">Explore the world<ArrowRight className="size-4" /></span></div>
          </Link>
          <div className="flex flex-col gap-4">
            <Link to="/mint" className="regal-glass regal-news-card flex items-center"><img src={guardians} alt="Voxel Guardian collection artwork" className="regal-small-image" loading="lazy" /><div className="min-w-0 p-4"><p className="text-[10px] font-mono uppercase text-regal-gold">◇ Identity</p><h3 className="regal-title mt-2 text-xl">Meet the Guardians</h3><p className="mt-2 text-xs leading-relaxed text-regal-muted">Block-derived creatures. Inscribed on Bitcoin.</p></div></Link>
            <Link to="/forge" className="regal-glass regal-news-card flex items-center"><img src={citadel.url} alt="Illustrated voxel architecture" className="regal-small-image" loading="lazy" /><div className="min-w-0 p-4"><p className="text-[10px] font-mono uppercase text-regal-gold">◇ Creation</p><h3 className="regal-title mt-2 text-xl">Build your legacy</h3><p className="mt-2 text-xs leading-relaxed text-regal-muted">Compose voxel structures in the Land Forge.</p></div></Link>
            <Link to="/experiences" className="flex flex-1 items-center justify-between gap-4 border-y border-regal-line py-5 text-regal-gold"><div><p className="text-[10px] font-mono uppercase">◇ Experiences</p><h3 className="regal-title mt-2 text-xl">More worlds await</h3></div><ArrowUpRight className="size-5 shrink-0" /></Link>
          </div>
          <aside className="regal-status border-y border-regal-line py-5" aria-labelledby="status-title">
            <div className="flex items-center justify-between"><h3 id="status-title" className="regal-title text-xl">Network & services</h3><Button variant="ghost" size="icon" onClick={refresh} aria-label="Refresh service status" title="Refresh status" className="text-regal-gold hover:bg-regal-panel hover:text-regal-paper"><RefreshCw className={`size-3.5 ${tip.isFetching || trades.isFetching || builders.isFetching ? "motion-safe:animate-spin" : ""}`} /></Button></div>
            <div className="regal-status-list mt-4">
              <StatusRow name="Bitcoin" detail={tip.data ? `Block ${tip.data.height.toLocaleString("en-US")}` : "mempool.space chain feed"} pending={tip.isPending} error={tip.isError} />
              <StatusRow name="BITMAP chronicle" detail="Indexed on-chain transfers" pending={trades.isPending} error={trades.isError} />
              <StatusRow name="Builder directory" detail="Published community pieces" pending={builders.isPending} error={builders.isError} />
            </div>
            <p className="mt-4 text-xs leading-relaxed text-regal-muted">Feed responses, not player counts or world-server health.</p>
            <Button asChild variant="outline" className="regal-button regal-button-outline mt-5 w-full"><Link to="/labs/l2-bridge">L2 connection hub<ArrowUpRight /></Link></Button>
          </aside>
        </div>
      </section>

      <section className="border-y border-regal-line bg-regal-panel/40 py-9">
        <div className="regal-content regal-feed-grid">
          <div><div className="flex items-center justify-between gap-4"><h2 className="regal-title text-2xl">The chain chronicle</h2><Link to="/history" className="text-xs text-regal-gold hover:text-regal-paper">View history ↗</Link></div><p className="mt-2 text-xs text-regal-muted">Recent indexed Bitcoin transfers · not editorial announcements</p>
            <div className="mt-5 divide-y divide-regal-line">
              {trades.isPending ? <p className="py-4 text-sm text-regal-muted">Reading chain records…</p> : trades.isError ? <p className="py-4 text-sm text-regal-muted">Chain records are temporarily unavailable.</p> : !trades.data?.length ? <p className="py-4 text-sm text-regal-muted">No indexed transfers to display.</p> : trades.data.slice(0, 4).map((trade) => <Link key={`${trade.txid}-${trade.bitmap_height}-${trade.hop}`} to="/bitmap/$block" params={{ block: String(trade.bitmap_height) }} className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3.5"><Bitcoin className="size-4 text-regal-gold" /><div className="min-w-0"><p className="text-sm group-hover:text-regal-gold">{trade.bitmap_height.toLocaleString("en-US")}.bitmap</p><p className="mt-1 text-[10px] font-mono text-regal-muted">{trade.block_height == null ? "Confirmation not indexed" : `Bitcoin block ${trade.block_height.toLocaleString("en-US")}`}</p></div><ArrowUpRight className="size-4 text-regal-gold" /></Link>)}
            </div>
          </div>
          <div><h2 className="regal-title text-2xl">The makers</h2><p className="mt-2 text-xs text-regal-muted">From the public community build directory</p><div className="mt-5 divide-y divide-regal-line">
            {builders.isPending ? <p className="py-4 text-sm text-regal-muted">Reading published pieces…</p> : builders.isError ? <p className="py-4 text-sm text-regal-muted">Builder directory is temporarily unavailable.</p> : !builders.data?.length ? <p className="py-4 text-sm text-regal-muted">No published makers to display.</p> : builders.data.slice(0, 3).map((builder) => <Link key={builder.address} to="/forge" className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3.5"><Hammer className="size-4 text-regal-gold" /><div className="min-w-0"><p className="truncate text-sm group-hover:text-regal-gold">{builder.latest.name}</p><p className="mt-1 text-[10px] font-mono text-regal-muted">{shortAddr(builder.address)} · {builder.pieces.toLocaleString("en-US")} pieces</p></div><ArrowUpRight className="size-4 text-regal-gold" /></Link>)}
          </div></div>
        </div>
      </section>
      <div className="regal-content flex flex-wrap items-center justify-between gap-4 pt-8 text-xs text-regal-muted"><span className="flex items-center gap-2"><Bitcoin className="size-4 text-regal-gold" />Ownership on Bitcoin. Experiences in BitmapWin.</span><Link to="/ownership" className="text-regal-gold hover:text-regal-paper">Verify your land<ArrowUpRight className="ml-2 inline size-3.5" /></Link></div>
    </div>
  );
}

function StatusRow({ name, detail, pending, error }: { name: string; detail: string; pending: boolean; error: boolean }) {
  return <div className="border-b border-regal-line py-3"><div className="flex items-center justify-between gap-2"><span className="text-sm">{name}</span><span className={`text-[10px] font-mono ${pending || error ? "text-regal-muted" : "text-signal"}`}>◇ {pending ? "CHECKING" : error ? "UNAVAILABLE" : "RESPONDING"}</span></div><p className="mt-1.5 text-[11px] text-regal-muted">{detail}</p></div>;
}