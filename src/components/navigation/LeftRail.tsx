import { Link, useRouterState } from "@tanstack/react-router";
import { Globe, Map as MapIcon, Hammer, Shield, IdCard, MoreHorizontal, X, Wrench, Sailboat, Pickaxe, Atom, Snowflake, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { LABS, MORE_GROUPS } from "@/lib/site-directory";

import { Button } from "@/components/ui/button";
import { MaturityBadge, MaturityFilters } from "@/components/navigation/Maturity";
import { matchesMaturity, maturityCounts, type MaturityFilter } from "@/lib/site-maturity";

type Item = { to: string; label: string; icon: LucideIcon; match: string[] };

// The five core pillars: every other page lives in MORE.
const CORE: Item[] = [
  { to: "/oasis", label: "WORLD", icon: Globe, match: ["/oasis", "/cities", "/map"] },
  { to: "/marketplace", label: "LAND", icon: MapIcon, match: ["/marketplace", "/bitmap", "/traits", "/history", "/leases", "/ownership", "/barter"] },
  { to: "/forge", label: "FORGE", icon: Hammer, match: ["/forge", "/studio", "/build", "/builds"] },
  { to: "/guardians", label: "GUARDIANS", icon: Shield, match: ["/guardians", "/mint", "/breed", "/command", "/codex", "/collections/guardians"] },
  { to: "/passport", label: "PASSPORT", icon: IdCard, match: ["/passport", "/my-land", "/inventory", "/wallet"] },
];

const SHORTCUTS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/tools", label: "All tools", icon: Wrench }, { to: "/shipyard", label: "Shipyard", icon: Sailboat },
  { to: "/mining", label: "Mining", icon: Pickaxe }, { to: "/matter", label: "Matter", icon: Atom }, { to: "/xmas", label: "Advent", icon: Snowflake },
];

const MORE = MORE_GROUPS;

const isOn = (path: string, m: string[]) => m.some((p) => path === p || path.startsWith(`${p}/`));

export function LeftRail() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [maturity, setMaturity] = useState<MaturityFilter>("all");
  const moreGroups = MORE.map((group) => ({ ...group, items: group.items.filter((item) => matchesMaturity(item.to, maturity)) })).filter((group) => group.items.length > 0);
  const labItems = LABS.filter((item) => matchesMaturity(item.to, maturity));
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, []);

  return (
    <>
      <nav aria-label="Main navigation" className="tk-hub fixed inset-y-0 left-0 z-[60] hidden w-56 flex-col border-r-2 border-border bg-background lg:flex">
        <Link to="/" aria-label="Home" className="flex h-14 items-center gap-2 border-b-2 border-border px-4">
          <span className="tk-cat-icon !size-7 font-display text-[11px] font-bold !text-bitcoin">BW</span>
          <span className="font-display text-sm font-bold text-foreground">BitmapWin</span>
        </Link>
        <div className="flex-1 overflow-y-auto p-3">
          <div className="px-2 pb-1 font-mono text-[10px] tracking-wider text-muted-foreground">PILLARS</div>
          <ul className="grid gap-1">
            {CORE.map(({ to, label, icon: I, match }) => {
              const on = isOn(path, match);
              return (
                <li key={to}>
                  <Link to={to} aria-current={on ? "page" : undefined} className={`tk-rail-item ${on ? "tk-rail-on" : "text-foreground/80"}`}>
                    <span className="tk-cat-icon"><I className="size-3.5" strokeWidth={1.8} /></span>
                    <span className="min-w-0 flex-1 font-mono text-[11px] tracking-wider">{label}</span><MaturityBadge to={to} />
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 px-2 pb-1 font-mono text-[10px] tracking-wider text-muted-foreground">SHORTCUTS</div>
          <ul className="grid gap-1">
            {SHORTCUTS.map(({ to, label, icon: I }) => (
              <li key={to}>
                <Link to={to} aria-current={isOn(path, [to]) ? "page" : undefined} className={`tk-rail-item ${isOn(path, [to]) ? "tk-rail-on" : "text-foreground/80"}`}>
                  <span className="tk-cat-icon"><I className="size-3.5" strokeWidth={1.8} /></span>
                  <span className="min-w-0 flex-1 text-[13px]">{label}</span><MaturityBadge to={to} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <Button variant="terminalGhost" type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`tk-rail-item m-3 !w-auto ${open ? "tk-rail-on" : "text-muted-foreground"}`}>
          <span className="tk-cat-icon">{open ? <X className="size-3.5" /> : <MoreHorizontal className="size-3.5" />}</span>
          <span className="font-mono text-[11px] tracking-wider">MORE</span>
        </Button>
      </nav>

      {open && (
        <>
          <div className="fixed inset-0 z-[58] hidden bg-background/60 backdrop-blur-sm lg:block" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside aria-label="More destinations" className="fixed inset-y-0 left-56 z-[59] hidden w-80 overflow-y-auto border-r border-border bg-background p-5 lg:block">
            <div className="label text-bitcoin">MORE</div>
            <p className="mt-1 text-xs text-muted-foreground">Everything else on BitmapWin.</p>
            <div className="mt-4"><MaturityFilters value={maturity} onChange={setMaturity} counts={maturityCounts([...MORE.flatMap((group) => group.items), ...LABS])} label="More navigation maturity" /></div>
            {moreGroups.map((g) => (
              <div key={g.title} className="mt-5">
                <div className="label text-[0.6rem] text-signal">{g.title}</div>
                <ul className="mt-2 grid gap-0.5">
                  {g.items.map((i) => (
                    <li key={i.to}>
                      <Link to={i.to} className={`flex min-h-11 items-center gap-2 rounded px-2 py-1.5 text-sm ${isOn(path, [i.to]) ? "bg-surface text-bitcoin" : "text-foreground/80 hover:bg-surface hover:text-foreground"}`}>
                        <span className="min-w-0 flex-1 leading-normal">{i.label}</span><MaturityBadge to={i.to} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {labItems.length > 0 && <div className="mt-6 border-t-2 border-border pt-4">
              <div className="label text-[0.6rem] text-signal">PROTOCOLS & UTILITIES</div>
              <ul className="mt-2 grid gap-0.5">
                {labItems.map((i) => (
                  <li key={i.to}>
                    <Link to={i.to} className={`flex min-h-11 items-center justify-between gap-2 rounded px-2 py-1.5 text-sm ${isOn(path, [i.to]) ? "bg-surface text-bitcoin" : "text-foreground/80 hover:bg-surface hover:text-foreground"}`}>
                      <span className="min-w-0 flex-1 leading-normal">{i.label}</span><MaturityBadge to={i.to} />
                      {i.tag && <span className="tk-spec shrink-0 !text-[9px]">{i.tag}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>}
          </aside>
        </>
      )}
    </>
  );
}
