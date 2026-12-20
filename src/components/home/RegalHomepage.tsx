import { ClientOnly, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Boxes, Compass, Globe, Hammer, Mountain, Search, Shield, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { parseOmnibar } from "@/components/home/OmnibarTerminal";
import { chainTipQuery } from "@/lib/block-props";
import { adventDay } from "@/lib/advent-voxels";
import { LABS, MORE_GROUPS } from "@/lib/site-directory";

import { MaturityBadge, MaturityFilters } from "@/components/navigation/Maturity";
import { matchesMaturity, maturityCounts, type MaturityFilter } from "@/lib/site-maturity";

const pillars = [
  { label: "WORLD", name: "The Oasis", to: "/oasis", Icon: Globe },
  { label: "LAND", name: "Your territory", to: "/marketplace", Icon: Compass },
  { label: "EXPERIENCES", name: "Living worlds", to: "/experiences", Icon: Boxes },
  { label: "IDENTITY", name: "Your passport", to: "/passport", Icon: Shield },
  { label: "CREATION", name: "The Forge", to: "/forge", Icon: Hammer },
] as const;

const WorldPreview = lazy(() => import("@/components/home/HeroVoxelDiorama3D"));

export function RegalHomepage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [tab, setTab] = useState("all");
  const [maturity, setMaturity] = useState<MaturityFilter>("all");
  const directoryItems = tab === "all" ? [...MORE_GROUPS.flatMap((group) => group.items), ...LABS] : tab === "labs" ? LABS : MORE_GROUPS.find((group) => group.id === tab)?.items ?? [];
  const visibleItems = directoryItems.filter((item) => matchesMaturity(item.to, maturity));
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);
  const heroRef = useRef<HTMLElement>(null);
  const tip = useQuery(chainTipQuery());
  const [advent, setAdvent] = useState(0);
  useEffect(() => { setAdvent(adventDay(new Date(), window.location.search)); }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    const node = heroRef.current;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? false));
    if (node) observer.observe(node);
    return () => { media.removeEventListener("change", update); observer.disconnect(); };
  }, []);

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
      <section ref={heroRef} className="oasis-home-hero tk-hub @container" aria-labelledby="realm-title">
        <div className="oasis-home-scene" role="img" aria-label="Oasis preview: land in the shape of Slovenia with real inscribed community builds and summoned Guardians standing inside its border on BITMAP tiles">
          <ClientOnly fallback={<div className="oasis-preview-loading">THE OASIS</div>}>
            <Suspense fallback={<div className="oasis-preview-loading">THE OASIS</div>}>
              <WorldPreview still={paused || reduced || !visible} />
            </Suspense>
          </ClientOnly>
        </div>
        <div className="oasis-home-topline regal-content">
          <span className="flex items-center gap-2 font-mono text-xs text-signal"><Globe className="size-4" /> THE OASIS · SLOVENIA IN 3D</span>
          <span className="font-mono text-[10px] text-muted-foreground">{tip.data ? `BITCOIN BLOCK ${tip.data.height.toLocaleString("en-US")}` : "BITCOIN-NATIVE WORLDS"}</span>
        </div>
        <div className="oasis-home-copy regal-content">
          <p className="font-mono text-[10px] uppercase text-signal">BitmapWin · Bitcoin-native worlds</p>
          <h1 id="realm-title" className="mt-4 font-display font-bold text-foreground">
            BITCOIN IS <br />THE FOUNDATION.<br /><span className="text-bitcoin">THE WORLD <br />IS YOURS.</span>
          </h1>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted-foreground">Every Bitcoin block is a place. The Oasis is Slovenia mapped as a 3D digital world, from the Julian Alps to the Adriatic. Explore it, discover BITMAP territory and give it a world of your own.</p>
          <Button asChild size="lg" className="tk-press oasis-home-enter mt-6 min-h-12 border-2 text-sm">
            <Link to="/oasis" search={{ height: 367613 }} preload={false}>Enter the World<ArrowRight className="size-4" /></Link>
          </Button>
          <p className="mt-3 font-mono text-[10px] text-muted-foreground">Free to explore · No wallet required</p>
        </div>
        <div className="oasis-home-caption regal-content">
          <div className="min-w-0"><p className="font-mono text-[10px] text-signal">{advent ? `❄ ${advent >= 24 ? "CHRISTMAS EVE" : `ADVENT DAY ${advent}`} · ` : ""}INSCRIBED BUILDS & GUARDIANS</p><p className="mt-1 text-xs text-muted-foreground">On-chain creations · Browser-rendered preview</p></div>
          <Button variant="terminalGhost" size="icon" aria-label={paused ? "Play world preview" : "Pause world preview"} title={paused ? "Play world preview" : "Pause world preview"} aria-pressed={paused} disabled={reduced} onClick={() => setPaused((value) => !value)} className="size-11 shrink-0 border-2">
            {paused || reduced ? <Play /> : <Pause />}
          </Button>
        </div>
      </section>

      <section className="tk-hub @container border-b border-border bg-background" aria-label="Discover your place">
        <div className="regal-content py-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-mono text-[10px] text-signal">YOUR NEXT CHAPTER</p><h2 className="mt-1 font-display text-xl font-bold text-foreground">Find your place. Make it yours.</h2></div>
            <p className="text-xs text-muted-foreground">The internet, but with land and people.</p>
          </div>
          <nav aria-label="Ecosystem pillars" className="mt-5 grid min-w-0 gap-3 @min-[32rem]:grid-cols-2 @min-[62rem]:grid-cols-5">
            {pillars.map(({ label, name, to, Icon }) => (
              <Link key={label} to={to} className="tk-card tk-press group flex min-w-0 items-center gap-3 p-4">
                <span className="tk-cat-icon !size-9"><Icon className="size-4" /></span>
                <div className="min-w-0 flex-1"><span className="font-mono text-[10px] text-signal">{label}</span><p className="truncate font-display text-sm font-bold text-foreground">{name}</p></div>
                <ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-bitcoin" />
              </Link>
            ))}
          </nav>
          <div role="region" className="tk-card mt-6 grid min-w-0 gap-4 p-4 @min-[48rem]:grid-cols-[minmax(0,1fr)_auto] @min-[48rem]:items-center" aria-labelledby="slovenia-title">
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-mono text-[10px] text-signal"><Mountain className="size-4 shrink-0" aria-hidden="true" /> SLOVENIA · MAPPED IN THE OASIS</p>
              <h3 id="slovenia-title" className="mt-2 font-display text-lg font-bold text-foreground">A real country as a 3D digital world</h3>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">The Oasis ground follows Slovenia's measured relief: the Julian Alps and Triglav in the north-west, the Ljubljana basin in the middle, the Pannonian plain in the north-east, and the Karst running down to the Adriatic in the south-west. Bitcoin blocks sit on top as BITMAP territory.</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {["Julian Alps", "Ljubljana basin", "Pannonian plain", "Karst & Adriatic"].map((region) => <li key={region} className="tk-spec">{region}</li>)}
              </ul>
            </div>
            <Link to="/oasis" preload={false} className="tk-btn tk-press min-h-11 shrink-0">Walk Slovenia<ArrowRight className="size-4" /></Link>
          </div>
          <form className="mt-6" onSubmit={submit}>
            <label htmlFor="home-world-search" className="font-mono text-[10px] text-muted-foreground">FIND A BITMAP, WALLET OR INSCRIPTION</label>
            <div className="tk-field mt-2 flex items-center">
              <Search className="ml-3 size-4 shrink-0 text-signal" aria-hidden="true" />
              <input id="home-world-search" aria-label="Search BITMAP, wallet or inscription" placeholder="Block, wallet address or inscription…" value={search} onChange={(e) => { setSearch(e.target.value); setInvalid(false); }} className="min-w-0 flex-1 !border-0 bg-transparent px-3 py-3 text-sm text-foreground !shadow-none outline-hidden placeholder:text-muted-foreground" />
              <Button type="submit" className="m-1 size-11 shrink-0 @min-[32rem]:w-auto" aria-label="Search"><span className="hidden @min-[32rem]:inline">Explore</span><ArrowRight className="size-4" /></Button>
            </div>
            {invalid && <p role="alert" className="mt-2 text-sm text-foreground">Enter a block number, Bitcoin address or inscription ID.</p>}
          </form>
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
            {[{ id: "all", title: "ALL SECTIONS" }, { id: "labs", title: "PROTOCOLS & UTILITIES" }, ...MORE_GROUPS].map((g) => (
              <Button variant="terminalGhost" key={g.id} type="button" role="tab" aria-selected={tab === g.id} onClick={() => setTab(g.id)}
                className={`tk-press min-h-11 border-2 px-3 py-2 shrink-0 whitespace-nowrap font-mono text-[11px] tracking-wider ${tab === g.id ? "border-bitcoin bg-bitcoin text-background" : "border-border text-foreground/80 hover:text-foreground"}`}>
                {g.title}
              </Button>
            ))}
          </div>
          <div className="mt-3"><MaturityFilters value={maturity} onChange={setMaturity} counts={maturityCounts(directoryItems)} label="Homepage directory maturity" /></div>
          <p role="status" className="mt-3 font-mono text-[10px] text-muted-foreground">{visibleItems.length.toLocaleString("en-US")} / {directoryItems.length.toLocaleString("en-US")} destinations</p>
          <ul role="tabpanel" className="mt-4 grid gap-2 @min-[34rem]:grid-cols-2 @min-[56rem]:grid-cols-3 @min-[80rem]:grid-cols-4">
            {visibleItems.map((i) => (
              <li key={i.to} className="min-w-0">
                <Link to={i.to} className="tk-card tk-press group flex min-h-12 min-w-0 items-center gap-2 p-3">
                  <span className="min-w-0 flex-1 text-sm leading-normal text-foreground">{i.label}</span>
                  <MaturityBadge to={i.to} />
                  {"tag" in i && i.tag && <span className="tk-spec shrink-0">{i.tag}</span>}
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-bitcoin" />
                </Link>
              </li>
            ))}
          </ul>
          {visibleItems.length === 0 && <div className="py-6"><p className="text-sm text-muted-foreground">No destinations match this section and maturity.</p><Button variant="terminalGhost" className="mt-3 min-h-11" onClick={() => { setTab("all"); setMaturity("all"); }}>Reset filters</Button></div>}
        </div>
      </section>
    </div>
  );
}
