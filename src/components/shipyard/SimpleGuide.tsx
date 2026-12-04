import { useState } from "react";
import { FileDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Hull, Hydrostatics } from "@/lib/shipyard";
import { sizeLike, tipTest, weightLike } from "@/lib/shipyard-simple";

const TONE = { good: "text-foreground", warn: "text-primary", bad: "text-destructive" } as const;

export function ShipyardSteps() {
  const steps = [
    ["1", "Pick a boat", "Tap any boat below to start from it."],
    ["2", "Change it", "Move the sliders and pick equipment. The boat changes as you go."],
    ["3", "Check it floats", "The boat check tells you if it stays upright."],
    ["4", "Get the plans", "Download the PDF with drawings, measurements and parts list."],
  ];
  return (
    <ol className="grid gap-2 @min-[40rem]:grid-cols-4">
      {steps.map(([n, t, d]) => (
        <li key={n} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 border border-border bg-card/40 p-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center border border-primary font-mono text-xs text-primary">{n}</span>
          <span className="min-w-0"><span className="block text-sm font-semibold">{t}</span><span className="block text-xs text-muted-foreground">{d}</span></span>
        </li>
      ))}
    </ol>
  );
}

export function BoatCheck({ hull, hs }: { hull: Hull; hs: Hydrostatics }) {
  const tip = tipTest(hs);
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const { shipyardPdf } = await import("@/lib/shipyard-pdf");
      const blob = await shipyardPdf(hull);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `${hull.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "vessel"}-plans.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      toast.error("Could not make the PDF. Please try again.");
    } finally { setBusy(false); }
  };
  return (
    <section className="space-y-3 border border-border bg-card/40 p-4" data-testid="boat-check">
      <p className="font-mono text-[10px] tracking-widest text-muted-foreground">BOAT CHECK · IN SIMPLE WORDS</p>
      <p className={`text-base font-semibold ${TONE[tip.tone]}`}>{tip.text}</p>
      <ul className="space-y-1 text-sm">
        <li><span className="text-muted-foreground">Size: </span>{sizeLike(hull.loa)}</li>
        <li><span className="text-muted-foreground">Weight: </span>{weightLike(hs.displacement)}</li>
        <li><span className="text-muted-foreground">Under water: </span>{hull.draft.toLocaleString("en-US", { maximumFractionDigits: 1 })} m deep</li>
      </ul>
      <Button onClick={download} disabled={busy} className="w-full"><FileDown className="h-4 w-4" /> {busy ? "Making plans…" : "Download building plans (PDF)"}</Button>
      <p className="text-[11px] text-muted-foreground">Six sheets: drawings, table of measurements, stability, sections, systems and parts list. Estimates only — a naval architect must check them before building.</p>
    </section>
  );
}
