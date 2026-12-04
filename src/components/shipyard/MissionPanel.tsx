import { Radio, Satellite, Waves } from "lucide-react";
import type { Hull } from "@/lib/shipyard";
import { MISSION_PROFILES, SENSORS, UPLINKS, DEFAULT_MISSION, missionBudget, normalizeMission, type MissionConfig, type Spec } from "@/lib/shipyard-mission";

const fmt = (v: number, d = 1) => v.toLocaleString("en-US", { maximumFractionDigits: d });
const field = "w-full min-w-0 border border-border bg-background px-2 py-1.5 font-mono text-xs";
const KEYS: [keyof Spec, string][] = [["massKg", "kg"], ["powerW", "W"], ["kbps", "kbps"]];

export function MissionPanel({ hull, onChange }: { hull: Hull; onChange: (m: MissionConfig) => void }) {
  const m = normalizeMission(hull.mission ?? DEFAULT_MISSION), b = missionBudget(m);
  const set = (patch: Partial<MissionConfig>) => onChange(normalizeMission({ ...m, ...patch }));
  const list = <K extends string>(kind: "sensors" | "uplinks", catalogue: Record<K, { label: string }>) => {
    const chosen = m[kind] as Partial<Record<K, Spec>>;
    return <ul className="space-y-2">{(Object.keys(catalogue) as K[]).map((id) => {
      const s = chosen[id];
      const toggle = () => { const next = { ...chosen }; if (s) delete next[id]; else next[id] = { massKg: null, powerW: null, kbps: null }; set({ [kind]: next }); };
      return <li key={id} className="min-w-0 space-y-1">
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!s} onChange={toggle} /><span className="min-w-0">{catalogue[id].label}</span></label>
        {s && <div className="grid grid-cols-3 gap-1 pl-5">{KEYS.map(([k, unit]) =>
          <input key={k} className={field} type="number" min={0} aria-label={`${catalogue[id].label} ${unit}`} placeholder={unit} value={s[k] ?? ""}
            onChange={(e) => set({ [kind]: { ...chosen, [id]: { ...s, [k]: e.target.value === "" ? null : Number(e.target.value) } } })} />)}</div>}
      </li>;
    })}</ul>;
  };
  const gap = (n: number) => n > 0 ? <span className="text-muted-foreground"> (+{n} blank)</span> : null;
  return <section className="space-y-5 border-y border-border py-5 @container" aria-label="Autonomous mission and sensor package">
    <h2 className="font-display text-xl">Mission & sensor package</h2>
    <div className="grid gap-6 @min-[48rem]:grid-cols-3">
      <div className="min-w-0 space-y-3">
        <h3 className="flex items-center gap-2 font-mono text-sm text-primary"><Waves className="size-4" /> Mission</h3>
        <select className={field} aria-label="Mission profile" value={m.profile} onChange={(e) => set({ profile: e.target.value as MissionConfig["profile"] })}>
          {Object.entries(MISSION_PROFILES).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
        </select>
        <p className="text-xs text-muted-foreground">{MISSION_PROFILES[m.profile].note}</p>
        <label className="block space-y-1"><span className="text-xs text-muted-foreground">Payload capacity (kg)</span>
          <input className={field} type="number" min={0} aria-label="Payload capacity" placeholder="Not set" value={m.payloadCapacityKg ?? ""} onChange={(e) => set({ payloadCapacityKg: e.target.value === "" ? null : Number(e.target.value) })} /></label>
        <label className="block space-y-1"><span className="text-xs text-muted-foreground">Logging interval (s)</span>
          <input className={field} type="number" min={1} aria-label="Logging interval" value={m.logIntervalS} onChange={(e) => set({ logIntervalS: Number(e.target.value) })} /></label>
      </div>
      <div className="min-w-0 space-y-3">
        <h3 className="flex items-center gap-2 font-mono text-sm text-primary"><Radio className="size-4" /> Sensors</h3>
        {list("sensors", SENSORS)}
      </div>
      <div className="min-w-0 space-y-3">
        <h3 className="flex items-center gap-2 font-mono text-sm text-primary"><Satellite className="size-4" /> Uplinks</h3>
        {list("uplinks", UPLINKS)}
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-t border-border pt-3 font-mono text-xs" data-testid="mission-budget">
          <dt className="text-muted-foreground">Package mass</dt><dd className="text-right">{fmt(b.massKg)} kg{gap(b.massMissing)}</dd>
          <dt className="text-muted-foreground">Payload margin</dt><dd className={`text-right ${b.payloadMarginKg !== null && b.payloadMarginKg < 0 ? "text-destructive" : ""}`}>{b.payloadMarginKg === null ? "Set capacity" : `${fmt(b.payloadMarginKg)} kg`}</dd>
          <dt className="text-muted-foreground">Power draw</dt><dd className="text-right">{fmt(b.powerW)} W{gap(b.powerMissing)}</dd>
          <dt className="text-muted-foreground">Sensor data</dt><dd className="text-right">{fmt(b.sensorKbps)} kbps{gap(b.sensorMissing)}</dd>
          <dt className="text-muted-foreground">Daily volume</dt><dd className="text-right">{fmt(b.dailyMB)} MB</dd>
          <dt className="text-muted-foreground">Uplink capacity</dt><dd className={`text-right ${b.linkFits === false ? "text-destructive" : ""}`}>{fmt(b.uplinkKbps)} kbps{gap(b.uplinkMissing)}</dd>
        </dl>
      </div>
    </div>
    <p className="text-[11px] text-muted-foreground">Enter mass, power and data rate from each part's own datasheet; blanks stay out of the totals. Saved in the blueprint as a research spec — not verified hardware or operational autonomy.</p>
  </section>;
}
