import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle, ArrowLeftRight, BarChart3, CalendarDays, ClipboardCheck, LayoutDashboard, ListChecks, LogOut,
  Settings, ShieldCheck, Users,
} from "lucide-react";
import { signOut, useAuthSession } from "@/lib/auth";
import { memberQuery, refQuery } from "@/lib/shiftlog/data";
import { ShiftlogContext, useShiftlog, type ShiftlogCtx } from "./context";
import { Avatar, Loading } from "./ui";

const LOCATION_KEY = "shiftlog.location";

const NAV = [
  { to: "/shiftlog", label: "Pregled", short: "Pregled", icon: LayoutDashboard },
  { to: "/shiftlog/urniki", label: "Urniki", short: "Urniki", icon: CalendarDays },
  { to: "/shiftlog/incidenti", label: "Incidenti", short: "Incidenti", icon: AlertTriangle },
  { to: "/shiftlog/ekipa", label: "Ekipa", short: "Ekipa", icon: Users },
  { to: "/shiftlog/naloge", label: "Naloge", short: "Naloge", icon: ListChecks },
] as const;

const SOON = [
  { label: "Predaje izmen", icon: ArrowLeftRight },
  { label: "Kontrolni seznami", icon: ClipboardCheck },
  { label: "Analitika", icon: BarChart3 },
  { label: "Nastavitve", icon: Settings },
];

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="inline-flex size-9 items-center justify-center rounded-xl bg-(--sl-orange) text-[#1a1205]">
        <ShieldCheck size={19} strokeWidth={2.4} />
      </span>
      <div className="leading-tight">
        <div className="text-[15px] font-bold tracking-tight">SHIFTLOG OS</div>
        <div className="text-[11px] sl-muted">Aroma · Meat Point</div>
      </div>
    </div>
  );
}

export function LocationSwitch() {
  const { locationId, setLocationId } = useShiftlog();
  const { data } = useQuery(refQuery);
  return (
    <div className="sl-seg overflow-x-auto" role="group" aria-label="Lokacija">
      {(data?.locations ?? []).map((l) => (
        <button key={l.id} type="button" aria-pressed={locationId === l.id} onClick={() => setLocationId(l.id)}>
          {l.name.toUpperCase()}
        </button>
      ))}
      <button type="button" aria-pressed={locationId === null} onClick={() => setLocationId(null)}>
        VSE LOKACIJE
      </button>
    </div>
  );
}

function Gate({ children }: { children: (ctx: Omit<ShiftlogCtx, "locationId" | "setLocationId">) => ReactNode }) {
  const { user, loading } = useAuthSession();
  const member = useQuery({ ...memberQuery(user?.id ?? ""), enabled: !!user });
  const row: { role: string; display_name: string } | null = member.data ?? null;

  if (loading || (user && member.isLoading)) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Loading label="Preverjanje dostopa …" />
      </div>
    );
  }

  if (!user || !row) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-5">
        <div className="sl-card w-full max-w-sm p-7 text-center">
          <div className="flex justify-center"><Brand /></div>
          <h1 className="mt-6 text-xl">{user ? "Ta račun nima dostopa" : "Zasebno območje"}</h1>
          <p className="mt-2 sl-muted">
            {user
              ? `Prijavljeni ste kot ${user.email ?? "neznan račun"}. Dostop do SHIFTLOG OS dodeli lastnik.`
              : "SHIFTLOG OS je namenjen samo pooblaščenim vodjem. Za nadaljevanje se prijavite."}
          </p>
          {member.error ? <p className="mt-2 text-xs text-red-300">Dostopa ni bilo mogoče preveriti. Poskusite znova.</p> : null}
          <div className="mt-6 flex flex-col gap-2">
            {user ? (
              <button type="button" className="sl-btn" onClick={() => void signOut()}>
                <LogOut size={15} /> Odjava
              </button>
            ) : (
              <Link to="/auth" search={{ next: "/shiftlog" }} className="sl-btn sl-btn--primary">
                Prijava
              </Link>
            )}
            <a href="/" className="sl-btn">Nazaj na spletno stran</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {children({
        userId: user.id,
        displayName: row.display_name || (user.email ?? "").split("@")[0] || "Vodja",
        role: row.role,
      })}
    </>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const ctx = useShiftlog();
  const path = useRouterState({ select: (s) => s.location.pathname }).replace(/\/$/, "");
  const { data } = useQuery(refQuery);
  const active = data?.locations.find((l) => l.id === ctx.locationId)?.name ?? "Vse lokacije";
  const isActive = (to: string) => (to === "/shiftlog" ? path === "/shiftlog" : path.startsWith(to));

  return (
    <div className="lg:pl-60">
      <aside className="sl-side fixed inset-y-0 left-0 z-30 hidden w-60 flex-col p-4 lg:flex">
        <Brand />
        <nav className="mt-7 flex flex-col gap-1" aria-label="SHIFTLOG OS">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="sl-nav-link" data-active={isActive(n.to)}>
              <n.icon size={17} /> {n.label}
            </Link>
          ))}
          <div className="sl-eyebrow mt-5 mb-1 px-3">V pripravi</div>
          {SOON.map((n) => (
            <span key={n.label} className="sl-nav-link" aria-disabled="true">
              <n.icon size={17} /> {n.label}
            </span>
          ))}
        </nav>
        <div className="mt-auto border-t border-(--sl-line) pt-4">
          <div className="flex items-center gap-3">
            <Avatar name={ctx.displayName} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{ctx.displayName}</div>
              <div className="truncate text-xs sl-muted">{active}</div>
            </div>
            <button type="button" className="sl-btn sl-btn--icon sl-btn--sm" onClick={() => void signOut()} aria-label="Odjava">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-(--sl-line) bg-[#080d18]/90 px-4 py-3 backdrop-blur lg:px-8">
        <div className="mr-auto lg:hidden"><Brand /></div>
        <div className="lg:hidden">
          <button type="button" className="sl-btn sl-btn--icon sl-btn--sm" onClick={() => void signOut()} aria-label="Odjava">
            <LogOut size={15} />
          </button>
        </div>
        <div className="w-full min-w-0 lg:w-auto"><LocationSwitch /></div>
      </header>

      <main className="mx-auto w-full max-w-[1400px] px-4 pt-5 pb-28 lg:px-8 lg:pb-12">{children}</main>

      <nav className="sl-tabbar lg:hidden" aria-label="SHIFTLOG OS">
        {NAV.map((n) => (
          <Link key={n.to} to={n.to} className="sl-tab" data-active={isActive(n.to)}>
            <n.icon size={19} /> {n.short}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function ShiftlogShell({ children }: { children: ReactNode }) {
  const [locationId, setLocation] = useState<string | null>(null);
  useEffect(() => {
    const saved = window.localStorage.getItem(LOCATION_KEY);
    if (saved) setLocation(saved);
  }, []);
  const setLocationId = useMemo(
    () => (id: string | null) => {
      setLocation(id);
      if (id) window.localStorage.setItem(LOCATION_KEY, id);
      else window.localStorage.removeItem(LOCATION_KEY);
    },
    [],
  );

  return (
    <div className="shiftlog" data-no-translate>
      <Gate>
        {(member) => (
          <ShiftlogContext.Provider value={{ ...member, locationId, setLocationId }}>
            <Frame>{children}</Frame>
          </ShiftlogContext.Provider>
        )}
      </Gate>
    </div>
  );
}
