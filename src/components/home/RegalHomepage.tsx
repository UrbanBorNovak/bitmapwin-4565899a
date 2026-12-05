import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Boxes, Compass, Globe, Hammer, Search, Shield, Pickaxe, Atom, ScanLine, Cable, Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { parseOmnibar } from "@/components/home/OmnibarTerminal";
import { chainTipQuery } from "@/lib/block-props";
import { LABS, MORE_GROUPS } from "@/lib/site-directory";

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
  const [tab, setTab] = useState("labs");
  const tip = useQuery(chainTipQuery());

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
    <div className="regal-home">
      <section className="tk-hub @container border-b border-border bg-background" aria-labelledby="realm-title">
        <div className="regal-content grid gap-8 py-10 @min-[64rem]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] @min-[64rem]:py-14">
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
          <nav aria-label="Ecosystem pillars" className="grid min-w-0 content-start gap-3 @min-[36rem]:grid-cols-2 @min-[64rem]:grid-cols-1 @min-[84rem]:grid-cols-2">
            {pillars.map(({ label, name, to, Icon }) => (
              <Link key={label} to={to} className="tk-card tk-press group flex min-w-0 items-center gap-3 p-4">
                <span className="tk-cat-icon !size-9"><Icon className="size-4" /></span>
                <div className="min-w-0 flex-1"><span className="font-mono text-[10px] text-signal">{label}</span><p className="truncate font-display text-sm font-bold text-foreground">{name}</p></div>
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-bitcoin" />
              </Link>
            ))}
            <Link to="/oasis" className="tk-card tk-press flex min-w-0 items-center gap-3 border-bitcoin p-4 ">
              <span className="tk-cat-icon !size-9 !text-bitcoin"><Globe className="size-4" /></span>
              <div className="min-w-0 flex-1"><span className="font-mono text-[10px] text-bitcoin">START HERE</span><p className="truncate font-display text-sm font-bold text-foreground">Enter the Oasis</p></div>
              <ArrowRight className="size-4 shrink-0 text-bitcoin" />
            </Link>
          </nav>
        </div>
      </section>

      <section className="tk-hub @container bg-background" aria-labelledby="directory-title">
        <div className="regal-content py-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-wider text-signal">DIRECTORY</p>
              <h2 id="directory-title" className="mt-1 font-display text-2xl font-bold text-foreground">Everything on BitmapWin</h2>
            </div>
            <Link to="/tools" className="tk-btn tk-press">All tools<ArrowRight className="size-4" /></Link>
          </div>
          <div role="tablist" aria-label="Directory sections" className="-mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-2 @min-[48rem]:flex-wrap @min-[48rem]:overflow-visible">
            {[{ id: "labs", title: "LABS & EXPERIMENTS" }, ...MORE_GROUPS].map((g) => (
              <button key={g.id} type="button" role="tab" aria-selected={tab === g.id} onClick={() => setTab(g.id)}
                className={`tk-press min-h-11 border-2 px-3 py-2 shrink-0 whitespace-nowrap font-mono text-[11px] tracking-wider ${tab === g.id ? "border-bitcoin bg-bitcoin text-background" : "border-border text-foreground/80 hover:text-foreground"}`}>
                {g.title}
              </button>
            ))}
          </div>
          <ul role="tabpanel" className="mt-4 grid gap-2 @min-[34rem]:grid-cols-2 @min-[56rem]:grid-cols-3 @min-[80rem]:grid-cols-4">
            {(tab === "labs" ? LABS : MORE_GROUPS.find((g) => g.id === tab)?.items ?? []).map((i) => (
              <li key={i.to} className="min-w-0">
                <Link to={i.to} className="tk-card tk-press group flex min-h-12 min-w-0 items-center gap-2 p-3">
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground">{i.label}</span>
                  {"tag" in i && i.tag && <span className="tk-spec shrink-0">{i.tag}</span>}
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-bitcoin" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
