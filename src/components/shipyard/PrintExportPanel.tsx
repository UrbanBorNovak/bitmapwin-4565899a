import { useState } from "react";
import { Download, LoaderCircle, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Hull } from "@/lib/shipyard";
import { FLEET_SECTIONS } from "@/lib/shipyard-modules";
import type { PrintPart } from "@/lib/shipyard-print";

type Prepared = { part: PrintPart; label: string; buffer: ArrayBuffer; dimensions: number[]; triangles: number; volume: number };
const fmt = (v: number, digits = 1) => v.toLocaleString("en-US", { maximumFractionDigits: digits });
const field = "w-full min-w-0 border border-border bg-background px-2 py-2 font-mono text-xs";

export function PrintExportPanel({ hull }: { hull: Hull }) {
  const [scale, setScale] = useState(100);
  const [bed, setBed] = useState([220, 220, 250]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [prepared, setPrepared] = useState<{ key: string; files: Prepared[] } | null>(null);
  const key = JSON.stringify([hull, scale]);
  const files = prepared?.key === key ? prepared.files : [];
  const valid = Number.isFinite(scale) && scale >= 1 && scale <= 1000 && bed.every((n) => Number.isFinite(n) && n > 0);
  const prepare = async () => {
    setBusy(true); setError("");
    try {
      const { printHull, binaryStl, inspectPrintMesh } = await import("@/lib/shipyard-print");
      const output: Prepared[] = [];
      const parts: { part: PrintPart; label: string }[] = [{ part: "whole", label: "Whole hull" }, ...FLEET_SECTIONS.map((s) => ({ part: s.id, label: s.name }))];
      for (const p of parts) {
        await new Promise((resolve) => setTimeout(resolve, 16));
        const mesh = printHull(hull, scale, p.part), report = inspectPrintMesh(mesh);
        output.push({ ...p, buffer: binaryStl(mesh), dimensions: report.boundsMm, triangles: report.triangles, volume: report.volumeMm3 / 1000 });
      }
      setPrepared({ key, files: output });
    } catch (e) { setError(e instanceof Error ? e.message : "Could not prepare this hull"); }
    finally { setBusy(false); }
  };
  const download = (file: Prepared) => {
    const blob = new Blob([file.buffer], { type: "model/stl" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url;
    a.download = `${hull.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "vessel"}-${file.part}-1-${scale}.stl`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  return <section className="space-y-4 border-y border-border py-5 @container" aria-label="Watertight STL exporter">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 font-display text-xl"><Printer className="size-5 text-primary" /> 3D-print hull prototypes</h2>
      <Button variant="outline" size="sm" disabled={busy || !valid} onClick={prepare}>
        {busy ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" /> : <Printer className="size-4" />}
        {busy ? "Checking solids…" : "Prepare STL files"}
      </Button>
    </div>
    <div className="grid gap-4 @min-[42rem]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <label className="block space-y-1"><span className="text-xs text-muted-foreground">Model scale · 1:</span>
        <input type="number" min={1} max={1000} step={1} aria-label="STL scale denominator" value={Number.isNaN(scale) ? "" : scale} onChange={(e) => setScale(e.target.valueAsNumber)} className={field} />
        <span className="flex flex-wrap gap-1 pt-1" role="group" aria-label="Scale presets">
          {[20, 50, 100, 200, 400].map((s) => <Button type="button" key={s} size="sm" variant={scale === s ? "default" : "outline"} aria-pressed={scale === s} onClick={() => setScale(s)}>1:{s}</Button>)}
        </span>
      </label>
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">Printer build volume (mm)</p>
        <div className="grid grid-cols-3 gap-2">{["X · length", "Y · width", "Z · height"].map((label, i) => <label key={label} className="min-w-0 space-y-1">
          <span className="block font-mono text-[10px] text-muted-foreground">{label}</span>
          <input type="number" min={1} step={1} aria-label={`Printer ${label}`} value={Number.isNaN(bed[i]) ? "" : bed[i]} className={field} onChange={(e) => setBed((b) => b.map((v, j) => i === j ? e.target.valueAsNumber : v))} />
        </label>)}</div>
        <p className="text-xs text-muted-foreground">Fit checks use X/Y rotation only, keel down. Allow extra room for supports, brim and slicer clearance.</p>
      </div>
    </div>
    {!valid && <p className="text-xs text-destructive" role="alert">Choose a scale from 1:1 to 1:1,000 and positive printer dimensions.</p>}
    {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
    {files.length > 0 && <div className="overflow-x-auto">
      <table className="w-full min-w-[570px] text-left text-xs">
        <thead className="border-b border-border font-mono text-[10px] text-muted-foreground"><tr><th className="py-2">SOLID · 1:{fmt(scale, 2)}</th><th>SIZE · X × Y × Z MM</th><th>VOLUME · CM³</th><th>PRINTER FIT</th><th className="text-right">STL</th></tr></thead>
        <tbody>{files.map((file) => {
          const [x = 0, y = 0, z = 0] = file.dimensions, [bx = 0, by = 0, bz = 0] = bed;
          const fits = z <= bz && ((x <= bx && y <= by) || (y <= bx && x <= by));
          return <tr key={file.part} className="border-b border-border/50">
            <td className="py-3"><p>{file.label}</p><p className="font-mono text-[10px] text-signal">Closed · {fmt(file.triangles, 0)} triangles</p></td>
            <td className="font-mono">{file.dimensions.map((v) => fmt(v, 2)).join(" × ")}</td>
            <td className="font-mono">{fmt(file.volume, 2)}</td>
            <td className={valid && fits ? "text-signal" : "text-primary"}>{!valid ? "Check dimensions" : fits ? "Fits envelope" : "Exceeds envelope"}</td>
            <td className="text-right"><Button variant="outline" size="icon" aria-label={`Download ${file.label} STL`} title={`Download ${file.label} STL`} onClick={() => download(file)}><Download className="size-4" /></Button></td>
          </tr>;
        })}</tbody>
      </table>
    </div>}
    <p className="border-l-2 border-primary pl-3 text-xs leading-relaxed text-muted-foreground">
      Solid hull envelopes only, with a closed deck and flat section ends. No hollow walls, alignment pins, equipment, propulsion parts or engineered connections.
      Based on sampled physical hull offsets, not the decorated 3D view; the stem is capped just inboard and zero-thickness bulb necks receive microscopic clearance.
      STL uses millimetres, X along the hull and Z up. Keel-down printing may require supports; set walls, infill and orientation in your slicer.
      Mesh closure is not proof of leak resistance, structural strength or seaworthiness. The fabrication budget above describes full-scale shell assumptions, not these solid scale models.
    </p>
  </section>;
}