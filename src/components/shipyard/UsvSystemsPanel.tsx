import { Download, Cpu, Zap, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Hull, Hydrostatics } from "@/lib/shipyard";
import { FLEET_SECTIONS } from "@/lib/shipyard-modules";
import { AUTONOMY, PROPULSION, PRINT_MATERIALS, estimateUsv, normalizeUsvConfig, systemsForHull, usvHardware, type UsvConfig } from "@/lib/shipyard-usv-config";

const fmt = (v: number, d = 1) => v.toLocaleString("en-US", { maximumFractionDigits: d });
const money = (v: number | null) => v === null ? "Unpriced" : `$${fmt(v, 2)}`;
const field = "w-full min-w-0 border border-border bg-background px-2 py-2 font-mono text-xs";

export function UsvSystemsPanel({ hull, hs, onChange }: { hull: Hull; hs: Hydrostatics; onChange: (c: UsvConfig) => void }) {
  const c = systemsForHull(hull);
  const estimate = estimateUsv(c, hull, hs.wetted, hs.waterplaneArea);
  const rows = usvHardware(c, hull.modules);
  const set = (patch: Partial<UsvConfig>) => onChange(normalizeUsvConfig({ ...c, ...patch }));
  const number = (key: keyof UsvConfig, label: string, min: number, max: number, step = 1) => <label className="min-w-0 space-y-1">
    <span className="block text-xs text-muted-foreground">{label}</span>
    <input className={field} aria-label={label} type="number" min={min} max={max} step={step} value={typeof c[key] === "number" ? c[key] : ""} placeholder="Unpriced"
      onChange={(e) => set({ [key]: e.target.value === "" ? null : Number(e.target.value) })} />
  </label>;
  const download = () => {
    const csv = ["Section,Part,Quantity,Unit USD,Total USD", ...rows.map((r) => `${r.section},${r.label},${r.qty},${r.unitUsd ?? ""},${r.totalUsd ?? ""}`),
      ...FLEET_SECTIONS.map((s) => `${s.id},Printed shell planning estimate,1,,${estimate.materialUsd === null || estimate.machineUsd === null ? "" : (estimate.materialUsd + estimate.machineUsd) * (s.to - s.from)}`),
      `,Known subtotal USD,,,${estimate.knownUsd}`, `,Unpriced lines,,,${estimate.missing}`,
      ",Excludes labor shipping tax tooling coatings validation and integration,,,",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "vessel-research-bom.csv"; a.click(); URL.revokeObjectURL(url);
  };
  return <section className="space-y-5 border-y border-border py-5 @container" aria-label="Vessel systems and budget">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-xl">Systems & fabrication budget</h2>
      <Button variant="outline" size="sm" onClick={download}><Download className="size-4" /> Export BOM</Button>
    </div>
    <div className="grid gap-6 @min-[48rem]:grid-cols-3">
      <div className="min-w-0 space-y-3">
        <h3 className="flex items-center gap-2 font-mono text-sm text-primary"><Zap className="size-4" /> Propulsion & energy</h3>
        <label className="block space-y-1"><span className="text-xs text-muted-foreground">Propulsion rig</span>
          <select className={field} aria-label="Propulsion rig" value={c.propulsion} onChange={(e) => set({ propulsion: e.target.value as UsvConfig["propulsion"] })}>
            {Object.entries(PROPULSION).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
          </select></label>
        <p className="text-xs text-muted-foreground">{PROPULSION[c.propulsion].note}</p>
        <div className="grid grid-cols-2 gap-3">
          {number("motorKw", "Rated kW per motor", 0.1, 10000, 0.1)}
          {number("batteryKwh", "Battery capacity (kWh)", 0.1, 10000, 0.1)}
          {number("dutyPct", "Average motor load (%)", 1, 100)}
          {number("hotelW", "Electronics load (W)", 0, 100000)}
        </div>
        <p className="font-mono text-sm text-signal">{fmt(estimate.enduranceH)} h energy-only estimate</p>
        <p className="text-xs text-muted-foreground">80% usable battery; {fmt(estimate.loadKw, 2)} kW average demand. No solar credit, speed, currents or sea-state model. Assumed inputs—not measured ratings. Hull powering curves remain at their original reference efficiency; equipment mass does not update KG.</p>
      </div>
      <div className="min-w-0 space-y-3">
        <h3 className="flex items-center gap-2 font-mono text-sm text-signal"><Cpu className="size-4" /> Autonomy research</h3>
        <label className="block space-y-1"><span className="text-xs text-muted-foreground">Research package</span>
          <select className={field} aria-label="Research package" value={c.autonomy} onChange={(e) => set({ autonomy: e.target.value as UsvConfig["autonomy"] })}>
            {Object.entries(AUTONOMY).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
          </select></label>
        <p className="text-sm">{AUTONOMY[c.autonomy].note}</p>
        <dl className="space-y-2 text-xs">
          <div><dt className="font-mono text-muted-foreground">CONTROL</dt><dd>ArduPilot Rover boat mode candidate; independent actuator controller.</dd></div>
          <div><dt className="font-mono text-muted-foreground">COMPUTE</dt><dd>{c.autonomy === "waypoint" ? "Autopilot only; no AI inference selected." : "Jetson-class edge computer candidate; local perception and sensor fusion."}</dd></div>
          <div><dt className="font-mono text-muted-foreground">SAFETY REQUIREMENTS</dt><dd>Remote override · independent stop · geofence · link-loss action · low-battery action.</dd></div>
        </dl>
        <p className="border-l-2 border-primary pl-3 text-xs text-muted-foreground">Equipment specification only. No AI models, controller integration or real vessel connection. No COLREGS compliance, autonomous safety or seaworthiness certification is claimed.</p>
      </div>
      <div className="min-w-0 space-y-3">
        <h3 className="flex items-center gap-2 font-mono text-sm text-primary"><Printer className="size-4" /> Printing assumptions</h3>
        <label className="block space-y-1"><span className="text-xs text-muted-foreground">Print material</span>
          <select className={field} aria-label="Print material" value={c.material} onChange={(e) => set({ material: e.target.value as UsvConfig["material"] })}>
            {Object.entries(PRINT_MATERIALS).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
          </select></label>
        <div className="grid grid-cols-2 gap-3">
          {number("wallMm", "Shell thickness (mm)", 1, 50, 0.5)}
          {number("allowancePct", "Extra material (%)", 0, 100)}
          {number("throughputKgH", "Print output (kg/h)", 0.01, 100, 0.01)}
          {number("materialUsdKg", "Material USD/kg", 0, 1e9, 0.1)}
          {number("machineUsdH", "Machine USD/hour", 0, 1e9, 0.1)}
        </div>
        <p className="text-xs text-muted-foreground">Nominal density {fmt(PRINT_MATERIALS[c.material].density)} kg/m³. Area = wetted surface + waterplane proxy for deck + estimated ribs / bulkheads. Section allocations use length shares, not sliced geometry. Actual resin, watertightness, joints and printer fit require engineering.</p>
      </div>
    </div>
    <div className="grid gap-4 border-y border-border py-4 @min-[40rem]:grid-cols-3">
      {FLEET_SECTIONS.map((s) => { const fraction = s.to - s.from;
        const priced = estimate.materialUsd !== null && estimate.machineUsd !== null;
        return <div key={s.id} className="space-y-1">
          <h3 className="font-mono text-xs text-primary">{s.name}</h3>
          <p className="font-mono text-sm">{fmt(estimate.massKg * fraction)} kg · {fmt(estimate.hours * fraction)} h</p>
          <p className="text-xs text-muted-foreground">Shell, deck & bulkhead allowance · {priced ? money(((estimate.materialUsd ?? 0) + (estimate.machineUsd ?? 0)) * fraction) : "Printing cost incomplete"}</p>
        </div>;
      })}
    </div>
    <div className="space-y-2">
      <h3 className="font-mono text-sm">Hardware bill of materials · USD</h3>
      <p className="text-xs text-muted-foreground">Prices start unknown; entered unit prices are your budget assumptions, not supplier quotes. Recheck battery and motor prices when ratings change. Selected bay equipment is included; retained archetype outfitting is not costed.</p>
      <div className="divide-y divide-border">
        {rows.map((r) => <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_5rem_5rem] items-center gap-2 py-2 @min-[40rem]:grid-cols-[minmax(0,1fr)_5rem_8rem_7rem]">
          <div className="min-w-0"><p className="text-sm">{r.label}</p><span className="font-mono text-[10px] text-muted-foreground">{r.section.toUpperCase()} · QTY {r.qty}</span></div>
          <span className="hidden text-right font-mono text-xs text-muted-foreground @min-[40rem]:block">× {r.qty}</span>
          <input type="number" aria-label={`${r.label} unit USD`} min={0} step={1} placeholder="USD" value={r.unitUsd ?? ""} className={field}
            onChange={(e) => { const prices = { ...c.prices }; if (e.target.value === "") delete prices[r.id]; else prices[r.id] = Number(e.target.value); set({ prices }); }} />
          <span className="break-words text-right font-mono text-xs">{money(r.totalUsd)}</span>
        </div>)}
      </div>
    </div>
    <div className="flex flex-wrap items-start justify-between gap-4 border-t border-border pt-4">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs"><dt>Material</dt><dd>{money(estimate.materialUsd)}</dd><dt>Machine time</dt><dd>{money(estimate.machineUsd)}</dd><dt>Priced hardware</dt><dd>{money(estimate.hardwareUsd)}</dd></dl>
      <div className="space-y-1 @min-[40rem]:text-right"><p className="font-mono text-xs text-muted-foreground">{estimate.missing ? "KNOWN SUBTOTAL · INCOMPLETE" : "ESTIMATED BUILD BUDGET"}</p>
        <p className="font-display text-2xl text-signal" data-testid="usv-total">{money(estimate.knownUsd)}</p>
        <p className="text-xs text-muted-foreground">{estimate.missing} unpriced lines · {fmt(estimate.massKg)} kg total print material</p>
      </div>
    </div>
    <p className="text-xs text-muted-foreground">Excludes retained archetype outfitting, labor, shipping, tax, tooling, coatings, unlisted payload, assembly, testing and regulatory approval. Full-scale printing is a hypothetical material estimate, not a fabrication recommendation for large vessels. No print-ready STL / 3MF parts or engineered watertight structure.</p>
  </section>;
}