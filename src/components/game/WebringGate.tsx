/**
 * Webring gates inside the Oasis: a BITMAP whose holder saved a public page is
 * a member of its rings, and from it you can hop to the ring's neighbours.
 * Membership comes only from saved public pages; nothing is stored for a hop.
 */
import { useQuery } from "@tanstack/react-query";
import { buildRings, ringGates } from "@/lib/webrings";
import { webringPagesQuery } from "@/lib/webrings-query";

export function WebringGate({ height, onHop }: { height: number; onHop: (height: number) => void }) {
  const q = useQuery(webringPagesQuery());
  const gates = ringGates(buildRings(q.data ?? []), height);
  if (gates.length === 0) return null;
  const btn = "min-h-9 rounded border border-border px-1 text-[11px] hover:border-signal hover:text-signal";
  return (
    <div data-testid="webring-gate" className="mt-3 space-y-2 border-t border-border pt-2">
      <div className="hud-telemetry-title">WEBRING GATES</div>
      {gates.map((g) => (
        <div key={g.slug}>
          <div className="truncate text-[11px] text-muted-foreground">{g.name} · {g.size.toLocaleString("en-US")} BITMAPS</div>
          <div className="mt-1 grid grid-cols-3 gap-1">
            <button type="button" className={btn} aria-label={`Previous in ${g.name}: ${g.prev}.bitmap`} onClick={() => onHop(g.prev)}>◄ {g.prev}</button>
            <button type="button" className={btn} aria-label={`Random BITMAP in ${g.name}`} onClick={() => onHop(g.others[Math.floor(Math.random() * g.others.length)] ?? g.next)}>RANDOM</button>
            <button type="button" className={btn} aria-label={`Next in ${g.name}: ${g.next}.bitmap`} onClick={() => onHop(g.next)}>{g.next} ►</button>
          </div>
        </div>
      ))}
    </div>
  );
}
