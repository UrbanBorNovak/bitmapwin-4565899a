import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { algorithmRates, rigEfficiency, withdrawalProgress } from "@/lib/unmineable-metrics";
import { minerStatusFn } from "@/lib/unmineable.functions";

export const Route = createFileRoute("/mining")({
  head: () => ({
    meta: [
      { title: "Live Miners — unMineable workers | BitmapWin" },
      { name: "description", content: "Live status of BitmapWin's mining rigs on unMineable: online workers, algorithms, hashrates and payouts." },
      { property: "og:title", content: "Live Miners — unMineable workers | BitmapWin" },
      { property: "og:description", content: "Live pool-reported workers, mined balances, referral earnings and withdrawal thresholds on BitmapWin." },
      { name: "twitter:card", content: "summary" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://bitmapwin.app/mining" },
    ],
    links: [{ rel: "canonical", href: "https://bitmapwin.app/mining" }],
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
      <p className="font-mono text-xs tracking-widest text-signal">LIVE · UNMINEABLE POOL</p>
      <h1 className="mt-2 font-display text-3xl font-bold">Active Miners</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Pool-reported status of our rigs, refreshed every minute. This is data from the unMineable pool, not an on-chain proof.
      </p>

      <TerminalStrip d={d} loading={q.isFetching} />

      <JoinCard />

      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="ONLINE" value={d ? `${d.online.toLocaleString("en-US")} / ${d.total.toLocaleString("en-US")}` : "…"} live={!!d && d.online > 0} />
        <Stat label="STATUS" value={!d ? "CHECKING" : !d.ok ? "UNREACHABLE" : d.online > 0 ? "MINING" : "IDLE"} live={!!d && d.online > 0} />
        <Stat label="CHECKED" value={d ? new Date(d.checkedAt).toLocaleTimeString("en-US") : "…"} />
      </section>

      {d && !d.ok && <p className="mt-6 rounded border border-primary/40 p-3 font-mono text-sm text-primary">{d.error}</p>}

      <section className="mt-10" aria-labelledby="mined-heading">
        <h2 id="mined-heading" className="font-display text-xl font-bold">Mined balances</h2>
        <p className="mt-2 text-sm text-muted-foreground">Pool-held balances, not lifetime production or confirmed wallet payouts. Coins are shown separately.</p>
        {d && d.assets === null && <p role="status" className="mt-3 text-sm text-muted-foreground">Balance data unavailable — try again on the next refresh.</p>}
        {!d && <p className="mt-3 text-muted-foreground">Checking balances…</p>}
        {d?.assets?.length === 0 && <p className="mt-3 text-muted-foreground">No accumulated balances reported.</p>}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {d?.assets?.map(asset => {
            const progress = withdrawalProgress(asset);
            const format = (v: string) => Number(v).toLocaleString("en-US", { maximumFractionDigits: 8 });
            return <article key={asset.coin} className="rounded-lg border border-border bg-card p-4" data-testid="mined-asset">
              <div className="flex items-center justify-between gap-2"><h3 className="font-mono text-sm">{asset.name} · {asset.coin}</h3>{asset.active && <span className="text-xs text-signal">ACTIVE</span>}</div>
              <p className="mt-3 break-words font-mono text-xl text-primary">{format(asset.balance)} {asset.coin}</p>
              {asset.coin === "BTC" && <p className="text-xs text-muted-foreground">{Math.round(Number(asset.balance) * 100_000_000).toLocaleString("en-US")} sats</p>}
              <dl className="mt-3 grid grid-cols-[1fr_auto] gap-1 text-xs"><dt className="text-muted-foreground">From mining</dt><dd>{format(asset.mined)} {asset.coin}</dd><dt className="text-muted-foreground">From referrals</dt><dd>{format(asset.referral)} {asset.coin}</dd></dl>
              {progress !== null && <div className="mt-4">
                <progress className="h-2 w-full appearance-none overflow-hidden rounded-sm bg-muted [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-signal [&::-moz-progress-bar]:bg-signal" value={progress} max={100} aria-label={`${asset.coin} minimum withdrawal progress`} />
                <p className="mt-1 text-xs text-muted-foreground">{progress.toLocaleString("en-US", { maximumFractionDigits: 1 })}% of minimum · {asset.threshold ? format(asset.threshold) : "—"} {asset.coin}</p>
                {progress >= 100 && <p className="mt-1 text-xs text-signal">Minimum reached · withdrawal rules still apply</p>}
              </div>}
              {progress === null && <p className="mt-3 text-xs text-muted-foreground">Minimum withdrawal unavailable</p>}
            </article>;
          })}
        </div>
      </section>
      {d?.ok && <section className="mt-8" aria-labelledby="rates-heading">
        <h2 id="rates-heading" className="font-mono text-xs text-muted-foreground">ONLINE HASHRATE · BY ALGORITHM</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">{algorithmRates(d.workers).map(rate => <Stat key={rate.algorithm} label={rate.algorithm.toUpperCase()} value={fmtHash(rate.hashrate)} live />)}</div>
      </section>}

      {d?.ok && <EfficiencyMatrix rates={algorithmRates(d.workers)} />}

      <h2 className="mt-10 font-mono text-xs tracking-widest text-muted-foreground">WORKERS</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {d?.workers.map((w) => (
          <article key={w.id} data-testid="miner-card" className="rounded-lg border border-border bg-card p-4 backdrop-blur-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <h3 className="truncate font-mono text-sm">{w.name}</h3>
              <span className={`shrink-0 rounded px-2 py-0.5 font-mono text-[11px] ${w.online ? "bg-signal/15 text-signal" : "bg-muted text-muted-foreground"}`}>
                {w.online ? "● ONLINE" : "○ OFFLINE"}
              </span>
            </div>
            <p className="mt-3 font-display text-2xl text-primary">{fmtHash(w.hashrate)}</p>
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

      <h2 className="mt-10 font-mono text-xs tracking-widest text-muted-foreground">
        COMMUNITY MINERS · USING {REF_CODE}{d ? ` · ${d.referredOnline.toLocaleString("en-US")} / ${d.referredTotal.toLocaleString("en-US")} ONLINE` : ""}
      </h2>
      <div data-testid="community-miners" className="mt-3 grid gap-3 sm:grid-cols-2">
        {d?.referred.map((w) => (
          <article key={w.id} className="rounded-lg border border-border bg-card p-4 backdrop-blur-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <h3 className="truncate font-mono text-sm">{w.name || "Unnamed worker"}</h3>
              <span className={`shrink-0 rounded px-2 py-0.5 font-mono text-[11px] ${w.online ? "bg-signal/15 text-signal" : "bg-muted text-muted-foreground"}`}>
                {w.online ? "● ONLINE" : "○ OFFLINE"}
              </span>
            </div>
            <p className="mt-3 font-display text-2xl text-primary">{fmtHash(w.hashrate)}</p>
            <p className="mt-2 font-mono text-[11px] text-muted-foreground">{w.algorithm.toUpperCase()} · last seen {ago(w.lastSeen, d.checkedAt)}</p>
          </article>
        ))}
        {d?.ok && d.referred.length === 0 && <p className="text-sm text-muted-foreground">No one is mining with our code yet — be the first.</p>}
      </div>

      <h2 className="mt-10 font-mono text-xs tracking-widest text-muted-foreground">PAYOUTS · LAST 30 DAYS</h2>
      {d?.payments.length ? (
        <ul className="mt-3 divide-y divide-border font-mono text-xs">
          {d.payments.map((p) => (
            <li key={p.id + p.timestamp} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-2">
              <span className="truncate">{new Date(p.timestamp).toLocaleDateString("en-US")} · {p.amount} {p.coin}</span>
              <span className="text-muted-foreground">{p.status}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">{!d ? "…" : !d.paymentsOk ? "Payout history unavailable — no payout total can be confirmed." : "No payouts in the last 30 days."}</p>
      )}
    </main>
  );
}

function Stat({ label, value, live }: { label: string; value: string; live?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="font-mono text-[10px] tracking-widest text-muted-foreground">{label}</p>
      <p className={`mt-1 font-mono text-lg ${live ? "text-signal" : ""}`}>{value}</p>
    </div>
  );
}

const REF_CODE = "U-M4GAI9";

function JoinCard() {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(REF_CODE).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  };
  return (
    <section data-testid="referral-card" className="mt-6 rounded-lg border border-primary/30 bg-primary/5 p-5 backdrop-blur-sm">
      <p className="font-mono text-[10px] tracking-widest text-primary">JOIN THE CREW</p>
      <h2 className="mt-1 font-display text-xl font-bold">Mine with us on unMineable</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Use our referral code when you set up your miner. Pool fee discounts and referral rewards follow unMineable's own rules.
      </p>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex">
        <code className="min-w-0 truncate rounded border border-border bg-background/40 px-3 py-2 font-mono text-lg text-primary">{REF_CODE}</code>
        <Button type="button" variant="outline" onClick={copy} className="shrink-0 rounded border border-primary/50 px-3 py-2 font-mono text-xs text-primary hover:bg-primary/10">
          {copied ? "COPIED" : "COPY CODE"}
        </Button>
        <a href="https://unmineable.com/" target="_blank" rel="noopener noreferrer" className="col-span-2 shrink-0 rounded bg-primary px-3 py-2 text-center font-mono text-xs font-bold text-primary-foreground hover:bg-primary/90">
          OPEN UNMINEABLE ↗
        </a>
      </div>
      <p className="mt-3 font-mono text-[11px] text-muted-foreground">
        In your miner, add it after your address: <span className="text-foreground">COIN:YOUR_ADDRESS.WORKER#{REF_CODE}</span>
      </p>
      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
        If your miner rejects "#", use <span className="text-foreground">COIN:YOUR_ADDRESS.WORKER?ref={REF_CODE}</span>, then restart the worker.
      </p>
    </section>
  );
}

type Status = Awaited<ReturnType<typeof minerStatusFn>>;

function TerminalStrip({ d, loading }: { d: Status | undefined; loading: boolean }) {
  const total = d?.ok ? algorithmRates(d.workers).length : 0;
  const lines = !d ? ["> connecting to pool api…"] : !d.ok ? ["> pool api unreachable", "> retrying on next refresh"] : [
    `> workers online ........ ${d.online.toLocaleString("en-US")}/${d.total.toLocaleString("en-US")}`,
    `> algorithms active ..... ${total.toLocaleString("en-US")}`,
    `> community miners ...... ${d.referredOnline.toLocaleString("en-US")}/${d.referredTotal.toLocaleString("en-US")}`,
    `> last check ............ ${new Date(d.checkedAt).toLocaleTimeString("en-US")}`,
  ];
  return (
    <section data-testid="terminal-strip" aria-label="Pool telemetry" className="mt-6 overflow-hidden rounded-lg border border-border bg-background/80 font-mono text-xs">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border px-3 py-2">
        <span className="truncate text-muted-foreground">bitmapwin@pool:~$ telemetry --live</span>
        <span className={`shrink-0 ${d?.ok && d.online > 0 ? "text-signal" : "text-muted-foreground"}`}>{loading ? "◌ SYNC" : d?.ok && d.online > 0 ? "● LIVE" : "○ IDLE"}</span>
      </div>
      <pre className="overflow-x-auto px-3 py-3 leading-relaxed text-foreground">{lines.join("\n")}<span className="animate-pulse text-signal">▌</span></pre>
    </section>
  );
}

function EfficiencyMatrix({ rates }: { rates: { algorithm: string; hashrate: number }[] }) {
  const [watts, setWatts] = useState<Record<string, string>>({});
  const [price, setPrice] = useState("0.15");
  const n = (v: string | undefined) => (v === undefined || v.trim() === "" ? Number.NaN : Number(v));
  const fmt = (v: number, digits = 2) => v.toLocaleString("en-US", { maximumFractionDigits: digits });
  return (
    <section className="mt-8" aria-labelledby="eff-heading" data-testid="efficiency-matrix">
      <h2 id="eff-heading" className="font-mono text-xs tracking-widest text-muted-foreground">EFFICIENCY MATRIX · LIVE HASHRATE × YOUR POWER</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Hashrate is live from the pool. Enter the wall power of the rigs on each algorithm and your electricity price; nothing is stored and no earnings are guessed.</p>
      <label className="mt-3 grid max-w-xs grid-cols-[minmax(0,1fr)_auto] items-center gap-2 font-mono text-xs">
        <span className="text-muted-foreground">POWER PRICE · per kWh</span>
        <input type="number" min="0" step="0.01" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="w-24 rounded border border-border bg-background px-2 py-1 text-right" aria-label="Electricity price per kWh" />
      </label>
      {rates.length === 0 && <p className="mt-3 text-sm text-muted-foreground">No online workers to measure.</p>}
      <div className="mt-3 overflow-x-auto rounded-lg border border-border">
        {rates.length > 0 && <table className="w-full min-w-[560px] font-mono text-xs">
          <thead className="bg-muted/40 text-left text-muted-foreground"><tr>
            <th className="px-3 py-2">ALGO</th><th className="px-3 py-2">HASHRATE</th><th className="px-3 py-2">WATTS</th><th className="px-3 py-2">J / kH</th><th className="px-3 py-2">H / W</th><th className="px-3 py-2">kWh / DAY</th><th className="px-3 py-2">COST / DAY</th>
          </tr></thead>
          <tbody>{rates.map((r) => {
            const e = rigEfficiency(r.hashrate, n(watts[r.algorithm]), n(price));
            return <tr key={r.algorithm} className="border-t border-border">
              <td className="px-3 py-2">{r.algorithm.toUpperCase()}</td>
              <td className="px-3 py-2 text-signal">{fmtHash(r.hashrate)}</td>
              <td className="px-3 py-2"><input type="number" min="0" inputMode="decimal" placeholder="—" value={watts[r.algorithm] ?? ""} onChange={(ev) => setWatts((w) => ({ ...w, [r.algorithm]: ev.target.value }))} className="w-20 rounded border border-border bg-background px-2 py-1 text-right" aria-label={`${r.algorithm} rig power in watts`} /></td>
              <td className="px-3 py-2 text-primary">{e ? fmt(e.joulesPerKh, 4) : "—"}</td>
              <td className="px-3 py-2">{e ? fmt(e.hashPerWatt) : "—"}</td>
              <td className="px-3 py-2">{e ? fmt(e.dailyKwh) : "—"}</td>
              <td className="px-3 py-2">{e?.dailyCost != null ? fmt(e.dailyCost) : "—"}</td>
            </tr>;
          })}</tbody>
        </table>}
      </div>
    </section>
  );
}
