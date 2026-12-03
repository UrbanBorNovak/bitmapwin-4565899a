import { useMemo, useState } from "react";
import type { Hull, Hydrostatics } from "@/lib/shipyard";
import { gzCurve, powerAt, powerCurve, rollPeriod } from "@/lib/shipyard-performance";

const n = (v: number, d = 1) => v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
const W = 320, H = 150, P = 28;

function Chart({ xs, ys, xMax, yMin, yMax, marks, xLabel, yLabel, testId }: {
  xs: number[]; ys: number[]; xMax: number; yMin: number; yMax: number; marks?: { x: number; label: string }[]; xLabel: string; yLabel: string; testId: string;
}) {
  const X = (x: number) => P + (x / xMax) * (W - P - 8);
  const Y = (y: number) => H - P + -((y - yMin) / (yMax - yMin || 1)) * (H - P - 8);
  const d = xs.map((x, i) => `${i ? "L" : "M"}${X(x).toFixed(1)},${Y(ys[i]!).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full" data-testid={testId} role="img" aria-label={`${yLabel} against ${xLabel}`}>
      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
        <line key={t} x1={P} x2={W - 8} y1={Y(yMin + t * (yMax - yMin))} y2={Y(yMin + t * (yMax - yMin))} className="stroke-border" strokeWidth={0.5} />
      ))}
      {yMin < 0 && <line x1={P} x2={W - 8} y1={Y(0)} y2={Y(0)} className="stroke-muted-foreground" strokeWidth={0.8} />}
      {marks?.map((m) => (
        <g key={m.label}>
          <line x1={X(m.x)} x2={X(m.x)} y1={8} y2={H - P} className="stroke-primary" strokeDasharray="3 3" strokeWidth={0.8} />
          <text x={X(m.x) + 3} y={16} className="fill-primary font-mono" fontSize={8}>{m.label}</text>
        </g>
      ))}
      <path d={d} fill="none" className="stroke-accent" strokeWidth={1.6} />
      <text x={W - 8} y={H - 8} textAnchor="end" className="fill-muted-foreground font-mono" fontSize={8}>{xLabel}</text>
      <text x={P + 4} y={H - P - 4} className="fill-muted-foreground font-mono" fontSize={8}>{yLabel}</text>
      <text x={P - 3} y={Y(yMax) + 3} textAnchor="end" className="fill-muted-foreground font-mono" fontSize={7}>{n(yMax, yMax < 10 ? 1 : 0)}</text>
      <text x={P - 3} y={Y(yMin) + 3} textAnchor="end" className="fill-muted-foreground font-mono" fontSize={7}>{n(yMin, Math.abs(yMin) < 10 ? 1 : 0)}</text>
    </svg>
  );
}

export function PerformancePanel({ hull, hs }: { hull: Hull; hs: Hydrostatics }) {
  const [kn, setKn] = useState(12);
  const st = useMemo(() => gzCurve(hull, hs), [hull, hs]);
  const pc = useMemo(() => powerCurve(hull, hs, 30), [hull, hs]);
  const at = powerAt(hull, hs, kn);
  const roll = rollPeriod(hull, hs);
  const gzMax = Math.max(0.1, ...st.curve.map((p) => p.gz));
  const gzMin = Math.min(0, ...st.curve.map((p) => p.gz));
  const passed = st.criteria.filter((c) => c.pass).length;
  return (
    <div className="grid gap-4 @min-[60rem]:grid-cols-2">
      <section className="space-y-3 border border-border bg-card/40 p-4" data-testid="stability-panel">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <p className="min-w-0 font-mono text-[10px] tracking-widest text-muted-foreground">LARGE-ANGLE STABILITY · GZ CURVE</p>
          <p className={`font-mono text-xs ${passed === st.criteria.length ? "text-accent" : "text-primary"}`}>{passed}/{st.criteria.length} IMO IS CHECKS</p>
        </div>
        <Chart testId="gz-chart" xs={st.curve.map((p) => p.deg)} ys={st.curve.map((p) => p.gz)} xMax={90} yMin={gzMin} yMax={gzMax}
          xLabel="heel °" yLabel="GZ m" marks={[{ x: st.deckEdgeDeg, label: `deck edge ${n(st.deckEdgeDeg, 0)}°` }]} />
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-xs">
          <dt className="text-muted-foreground">Max GZ</dt><dd className="text-right">{n(st.maxGz, 2)} m at {st.maxGzDeg}°</dd>
          <dt className="text-muted-foreground">Vanishing angle</dt><dd className="text-right">{st.vanishingDeg}°</dd>
          <dt className="text-muted-foreground">Natural roll period</dt><dd className="text-right">{roll ? `${n(roll, 1)} s` : "—"}</dd>
        </dl>
        <ul className="space-y-1 font-mono text-[11px]">
          {st.criteria.map((c) => (
            <li key={c.label} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2">
              <span className="min-w-0 truncate text-muted-foreground">{c.label} ≥ {c.limit} {c.unit}</span>
              <span>{n(c.value, c.unit === "°" ? 0 : 3)}</span>
              <span className={c.pass ? "text-accent" : "text-destructive"}>{c.pass ? "PASS" : "FAIL"}</span>
            </li>
          ))}
        </ul>
        <p className="text-[11px] leading-snug text-muted-foreground">Wall-sided GZ up to deck-edge immersion, then an estimated fade to vanishing. Criteria follow the IMO 2008 Intact Stability Code general checks; this is an estimate, not an approved stability booklet.</p>
      </section>

      <section className="space-y-3 border border-border bg-card/40 p-4" data-testid="powering-panel">
        <p className="font-mono text-[10px] tracking-widest text-muted-foreground">RESISTANCE & POWERING · CALM WATER</p>
        <Chart testId="power-chart" xs={pc.map((p) => p.kn)} ys={pc.map((p) => p.pb / 1000)} xMax={30} yMin={0} yMax={Math.max(0.01, ...pc.map((p) => p.pb / 1000))}
          xLabel="speed kn" yLabel="brake MW" marks={[{ x: kn, label: `${kn} kn` }]} />
        <label className="block space-y-1">
          <span className="flex justify-between font-mono text-xs"><span className="text-muted-foreground">Service speed</span><span>{kn} kn</span></span>
          <input type="range" aria-label="Service speed" min={1} max={30} step={1} value={kn} onChange={(e) => setKn(Number(e.target.value))} className="w-full accent-primary" />
        </label>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-xs">
          <dt className="text-muted-foreground">Froude number</dt><dd className="text-right">{n(at.fn, 3)}</dd>
          <dt className="text-muted-foreground">Total resistance</dt><dd className="text-right">{n(at.rt, 1)} kN</dd>
          <dt className="text-muted-foreground">Effective power</dt><dd className="text-right">{n(at.pe, 0)} kW</dd>
          <dt className="text-muted-foreground">Brake power</dt><dd className="text-right" data-testid="brake-power">{n(at.pb, 0)} kW · {n(at.pb * 1.341, 0)} hp</dd>
          <dt className="text-muted-foreground">Hull speed regime</dt><dd className="text-right">{at.fn < 0.25 ? "displacement" : at.fn < 0.4 ? "hump / wave-making" : "semi-planing"}</dd>
        </dl>
        <p className="text-[11px] leading-snug text-muted-foreground">ITTC-1957 friction with a form factor, a simplified wave-making term and 0.65 overall propulsive efficiency. Good for comparing designs, not for sizing a real engine.</p>
      </section>
    </div>
  );
}
