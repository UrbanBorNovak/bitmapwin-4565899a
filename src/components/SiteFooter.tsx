import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { LABS } from "@/lib/site-directory";

// Five columns mirroring the homepage pillars and header menus.
const GROUPS: { label: string; items: { to: string; label: string }[] }[] = [
  { label: "WORLD", items: [
    { to: "/oasis", label: "Enter the Oasis" }, { to: "/play", label: "Living Cards" },
    { to: "/biternam", label: "Biternam quests" }, { to: "/cities", label: "Visit cities" },
    { to: "/trading-post", label: "Trading post" } ] },
  { label: "LAND", items: [
    { to: "/marketplace", label: "BITMAP market" }, { to: "/leases", label: "Leases" },
    { to: "/history", label: "Sales history" }, { to: "/ownership", label: "Verify ownership" },
    { to: "/traits", label: "Traits" } ] },
  { label: "CREATION", items: [
    { to: "/forge", label: "Land Forge" }, { to: "/studio", label: "Studio" },
    { to: "/builds", label: "Community builds" }, { to: "/extenders", label: "Extenders" },
    { to: "/tools", label: "Tools & utilities" } ] },
  { label: "IDENTITY", items: [
    { to: "/passport", label: "My passport" }, { to: "/mint", label: "Mint Guardian" },
    { to: "/codex", label: "Codex" }, { to: "/command", label: "Command centre" },
    { to: "/breed", label: "Breeding lab" } ] },
  { label: "GUIDES & CODE", items: [
    { to: "/land-101", label: "Land 101" }, { to: "/guardians-guide", label: "Guardians guide" },
    { to: "/play-guide", label: "Player guide" }, { to: "/docs", label: "Docs & SDK" },
    { to: "/dev-tools", label: "Developer tools" } ] },
  { label: "LABS", items: LABS.slice(0, 5) },
];

const EXTRA = [
  { to: "/about", label: "About" }, { to: "/download", label: "Windows app" },
  { to: "/store-kit", label: "Store kit" }, { to: "/collections", label: "The Otherthings" },
  { to: "/beta", label: "Beta 0.9" },
];

export function SiteFooter() {
  return (
    <footer className="site-footer border-t-2 border-border bg-background px-4 pt-10 pb-24 md:px-6">
      <div className="mx-auto max-w-[1400px] @container">
        <div className="grid gap-8 @min-[80rem]:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center border-2 border-foreground bg-bitcoin font-display text-lg font-bold text-background">B</span>
              <span className="font-display text-lg font-bold text-foreground">BITMAPWIN</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Bitcoin-native worlds. Ownership checked on Bitcoin, experiences in BitmapWin.</p>
            <span className="tk-chip tk-chip-signal mt-4 inline-flex">● REAL BLOCKS · LIVE ORDINALS</span>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-3 @min-[40rem]:grid-cols-3 @min-[60rem]:grid-cols-6">
            {GROUPS.map((g) => (
              <div key={g.label} className="tk-card min-w-0 border-2 border-border p-4">
                <div className="font-mono text-[10px] tracking-wider text-signal">{g.label}</div>
                <ul className="mt-2">
                  {g.items.map((item) => (
                    <li key={item.to}>
                      <Link to={item.to} className="flex min-h-10 items-center py-1 text-sm leading-snug text-muted-foreground hover:text-foreground">{item.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-8 flex flex-col gap-4 border-t-2 border-border pt-5 @min-[50rem]:flex-row @min-[50rem]:items-center @min-[50rem]:justify-between">
          <div className="flex flex-wrap gap-x-1 text-sm">
            {EXTRA.map((l) => <Link key={l.to} to={l.to} className="inline-flex min-h-10 items-center px-2 text-muted-foreground hover:text-bitcoin">{l.label}</Link>)}
            <a href="https://github.com/UrbanBorNovak/bitmapwin-bot-starter" target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 px-2 text-muted-foreground hover:text-bitcoin">Bot starter kit<ArrowUpRight className="size-3" /></a>
          </div>
          <p className="font-mono text-[10px] leading-relaxed text-muted-foreground">
            LiveOCI indexing &amp; on-chain Bitmon by <a href="https://x.com/boppleton" target="_blank" rel="noreferrer" className="text-bitcoin hover:text-foreground">@boppleton</a>
          </p>
        </div>
        <p className="mt-4 font-mono text-[10px] leading-relaxed text-muted-foreground">
          Props to Dev9 · Bop · Bill · 9 · Tornado H. Thompson · Elevated Dabber · Bitlodo · Mononaut · Bitmap Sunset — built with love for the BITMAP community. <span className="italic text-bitcoin">Bitmaps truly, Urban</span>
        </p>
      </div>
    </footer>
  );
}
