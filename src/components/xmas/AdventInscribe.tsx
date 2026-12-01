import { useEffect, useMemo, useState } from "react";
import { ShadowInscriber } from "@/components/territory/ShadowInscriber";
import { adventImageUrl } from "@/lib/advent";

/** Shows a door's 16×16 winter pixel PNG and lets the visitor inscribe those exact bytes. */
export function AdventInscribe({ day, motif }: { day: number; motif: string }) {
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [show, setShow] = useState(false);
  const url = adventImageUrl(day);
  const file = useMemo(() => (bytes ? { type: "image/png", bytes } : undefined), [bytes]);
  useEffect(() => {
    let live = true;
    fetch(url).then((r) => r.arrayBuffer()).then((b) => { if (live) setBytes(new Uint8Array(b)); }).catch(() => {});
    return () => { live = false; };
  }, [url]);
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
      <img src={url} alt={`Day ${day} pixel art: ${motif}`} width={16} height={16} className="h-32 w-32 border border-border [image-rendering:pixelated]" />
      <div className="min-w-0 space-y-2">
        <p className="text-xs text-signal">DAY {day} PIXEL · {motif.toUpperCase()}</p>
        <p className="text-xs text-muted-foreground font-sans">A 16×16 PNG{bytes ? ` · ${bytes.length.toLocaleString("en-US")} bytes` : ""}. Inscribing puts these exact bytes on Bitcoin as an ordinal in your wallet; you pay only the miner fee.</p>
        {!show ? (
          <button className="btn-term" disabled={!bytes} onClick={() => setShow(true)}>[ INSCRIBE THIS PIXEL ]</button>
        ) : bytes ? (
          <ShadowInscriber
            slug={`advent-${day}`}
            height={0}
            index={day}
            digest={`advent-2026-day-${day}`}
            initialFile={file}
            artifactLabel={`ADVENT DAY ${day}`}
            actionLabel="INSCRIBE PIXEL"
            description="This exact PNG is inscribed as a new ordinal sent to your wallet. Nothing else is attached."
            allowUpload={false}
          />
        ) : null}
      </div>
    </div>
  );
}
