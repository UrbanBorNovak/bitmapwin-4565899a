import { Button } from "@/components/ui/button";
import { MATURITY_INFO, MATURITY_TIERS, maturityFor, type MaturityFilter } from "@/lib/site-maturity";

export function MaturityBadge({ to }: { to: string }) {
  const stage = maturityFor(to);
  if (!stage) return <span className="shrink-0 border-2 border-border px-1.5 py-0.5 font-mono text-[9px] leading-normal text-muted-foreground">EXTERNAL</span>;
  const info = MATURITY_INFO[stage];
  const color = stage === "live" ? "border-signal/50 text-signal" : stage === "beta" ? "border-bitcoin/50 text-bitcoin" : "border-border text-muted-foreground";
  return <span title={info.description} aria-label={`${info.label}: ${info.description}`} className={`shrink-0 border-2 px-1.5 py-0.5 font-mono text-[9px] leading-normal uppercase ${color}`}>{info.label}</span>;
}

export function MaturityFilters({ value, onChange, counts, label }: {
  value: MaturityFilter;
  onChange: (value: MaturityFilter) => void;
  counts: Record<MaturityFilter, number>;
  label: string;
}) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
    {(["all", ...MATURITY_TIERS] as const).map((stage) => <Button key={stage} type="button" variant={value === stage ? "terminal" : "terminalGhost"} size="sm" className="min-h-11 gap-1.5 border-2 px-2 font-mono text-[11px]" aria-pressed={value === stage} onClick={() => onChange(stage)}>
      {stage === "all" ? "All" : MATURITY_INFO[stage].label}<span className="text-[10px] opacity-75">{counts[stage].toLocaleString("en-US")}</span>
    </Button>)}
  </div>;
}