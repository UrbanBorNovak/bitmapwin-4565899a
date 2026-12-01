import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { minerStatusFn } from "@/lib/unmineable.functions";

export const Route = createFileRoute("/mining")({
  head: () => ({
    meta: [
      { title: "Live Miners — unMineable workers | BitmapWin" },
      { name: "description", content: "Live status of BitmapWin's mining rigs on unMineable: online workers, algorithms, hashrates and payouts." },
    ],
  }),
  component: MiningPage,
});

function fmtHash(h: number) {
  const u = ["H/s", "kH/s", "MH/s", "GH/s", "TH/s", "PH/s", "EH/s"];
  let i = 0;
  while (h >= 1000 && i < u.length - 1) { h /= 1000; i++; }
  return `${h.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${u[i]}`;
}
function ago(ms: number, now: number) {
  if (!ms) return "—";
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  return `${Math.round(s / 3600)}h ago`;
}

function MiningPage() {
  const q = useQuery({ queryKey: ["miner-status"], queryFn: () => minerStatusFn(), refetchInterval: 60_000 });
  const d = q.data;
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 font-sans">
      <p className="font-mono text-xs tracking-widest text-cyan-300/80">LIVE · UNMINEABLE POOL</p>
      <h1 className="mt-2 font-display text-3xl font-bold">Active Miners</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Pool-reported status of our rigs, refreshed every minute. This is data from the unMineable pool, not an on-chain proof.
      </p>

      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="ONLINE" value={d ? `${d.online.toLocaleString("en-US")} / ${d.total.toLocaleString("en-US")}` : "…"} live={!!d && d.online > 0} />
        <Stat label="STATUS" value={!d ? "CHECKING" : !d.ok ? "UNREACHABLE" : d.online > 0 ? "MINING" : "IDLE"} live={!!d && d.online > 0} />
        <Stat label="CHECKED" value={d ? new Date(d.checkedAt).toLocaleTimeString("en-US") : "…"} />
      </section>

      {d && !d.ok && <p className="mt-6 rounded border border-orange-500/40 p-3 font-mono text-sm text-orange-300">{d.error}</p>}

      <h2 className="mt-10 font-mono text-xs tracking-widest text-muted-foreground">WORKERS</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {d?.workers.map((w) => (
          <article key={w.id} data-testid="miner-card" className="rounded-lg border border-white/10 bg-white/[0.03] p-4 backdrop-blur-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <h3 className="truncate font-mono text-sm">{w.name}</h3>
              <span className={`shrink-0 rounded px-2 py-0.5 font-mono text-[11px] ${w.online ? "bg-cyan-400/15 text-cyan-300" : "bg-white/5 text-muted-foreground"}`}>
                {w.online ? "● ONLINE" : "○ OFFLINE"}
              </span>
            </div>
            <p className="mt-3 font-display text-2xl text-orange-400">{fmtHash(w.hashrate)}</p>
            <dl className="mt-3 grid grid-cols-2 gap-1 font-mono text-[11px] text-muted-foreground">
              <dt>ALGO</dt><dd className="text-foreground">{w.algorithm.toUpperCase()}</dd>
              <dt>REGION</dt><dd className="text-foreground">{w.region}</dd>
              <dt>MINER</dt><dd className="truncate text-foreground">{w.agent}</dd>
              <dt>LAST SEEN</dt><dd className="text-foreground">{ago(w.lastSeen, d.checkedAt)}</dd>
            </dl>
          </article>
        ))}
        {d?.ok && d.workers.length === 0 && <p className="text-sm text-muted-foreground">No workers reported.</p>}
      </div>

      <h2 className="mt-10 font-mono text-xs tracking-widest text-muted-foreground">PAYOUTS · LAST 30 DAYS</h2>
      {d?.payments.length ? (
        <ul className="mt-3 divide-y divide-white/10 font-mono text-xs">
          {d.payments.map((p) => (
            <li key={p.id + p.timestamp} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-2">
              <span className="truncate">{new Date(p.timestamp).toLocaleDateString("en-US")} · {p.amount} {p.coin}</span>
              <span className="text-muted-foreground">{p.status}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">{d ? "No payouts in the last 30 days." : "…"}</p>
      )}
    </main>
  );
}

function Stat({ label, value, live }: { label: string; value: string; live?: boolean }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
      <p className="font-mono text-[10px] tracking-widest text-muted-foreground">{label}</p>
      <p className={`mt-1 font-mono text-lg ${live ? "text-cyan-300" : ""}`}>{value}</p>
    </div>
  );
}
