import { Boxes, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Hull } from "@/lib/shipyard";
import { EQUIPMENT, FLEET_SECTIONS, equipmentFits, normalizeModules, type EquipmentId, type FleetModules } from "@/lib/shipyard-modules";

export function FleetModulesPanel({ hull, onChange }: { hull: Hull; onChange: (m: FleetModules) => void }) {
  const modules = normalizeModules(hull.modules);
  return <section className="space-y-4 border-y border-border py-5 @container" aria-label="Fleet module specification">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 font-display text-xl"><Boxes className="size-5 text-primary" /> Modular vessel configuration</h2>
      <Button variant="outline" size="sm" onClick={() => onChange(normalizeModules(null))}><RotateCcw className="size-4" /> Reset bays</Button>
    </div>
    <div className="grid gap-6 @min-[40rem]:grid-cols-3">
      {[...FLEET_SECTIONS].reverse().map((s) => <div key={s.id} className="min-w-0 space-y-3">
        <div className="space-y-1"><h3 className="font-mono text-sm text-primary">{s.name}</h3>
          <p className="font-mono text-sm text-signal">{(hull.loa * (s.to - s.from)).toLocaleString("en-US", { maximumFractionDigits: 2 })} m <span className="text-xs text-muted-foreground">· {Math.round((s.to - s.from) * 100)}% LOA</span></p></div>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" className="accent-primary" aria-label={`${s.id} role outfitting`} checked={modules[s.id].roleOutfit}
          onChange={(e) => onChange({ ...modules, [s.id]: { ...modules[s.id], roleOutfit: e.target.checked } })} /> Retain archetype outfitting</label>
        {modules[s.id].slots.map((id, i) => <label key={i} className="block space-y-1">
          <span className="text-xs text-muted-foreground">Equipment bay {i === 0 ? "A" : "B"}</span>
          <select aria-label={`${s.id} equipment bay ${i === 0 ? "A" : "B"}`} className="w-full min-w-0 border border-border bg-background px-2 py-2 font-mono text-xs" value={id}
            onChange={(e) => { const slots: [EquipmentId, EquipmentId] = [...modules[s.id].slots]; slots[i] = e.target.value as EquipmentId; onChange({ ...modules, [s.id]: { ...modules[s.id], slots } }); }}>
            {Object.entries(EQUIPMENT).filter(([key]) => equipmentFits(key as EquipmentId, s.id)).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
          </select>
        </label>)}
      </div>)}
    </div>
    <p className="text-xs text-muted-foreground">Concept section boundaries and equipment envelopes—not engineered joints, load-rated mounts or print-ready parts. Bay sizing scales with the hull; clearances and payload masses require review. Hydrostatics describe the assembled hull and do not include equipment weight.</p>
  </section>;
}