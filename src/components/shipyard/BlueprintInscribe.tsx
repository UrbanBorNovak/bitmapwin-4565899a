import { useMemo, useState } from "react";
import { ShadowInscriber } from "@/components/territory/ShadowInscriber";

type Stage = "idle" | "review" | "inscribe";

/** Freezes the exact blueprint bytes, shows them for review, and only then opens the inscription flow. */
export function BlueprintInscribe({ json, name }: { json: string; name: string }) {
  const [stage, setStage] = useState<Stage>("idle");
  const [frozen, setFrozen] = useState<{ text: string; name: string } | null>(null);
  const [ok, setOk] = useState(false);
  const bytes = useMemo(() => (frozen ? new TextEncoder().encode(frozen.text) : null), [frozen]);
  const file = useMemo(() => (bytes ? { type: "application/json", bytes } : undefined), [bytes]);
  const changed = frozen !== null && frozen.text !== json;

  const start = () => { setFrozen({ text: json, name }); setOk(false); setStage("review"); };
  const cancel = () => { setStage("idle"); setFrozen(null); setOk(false); };

  if (stage === "idle")
    return (
      <button type="button" onClick={start} className="border border-primary bg-primary/10 px-3 py-1.5 font-mono text-[11px] tracking-widest text-primary">
        REVIEW & INSCRIBE
      </button>
    );

  return (
    <div className="space-y-3 border border-primary/50 bg-card p-3" data-testid="inscribe-review">
      <p className="font-mono text-[10px] tracking-widest text-primary">
        {stage === "review" ? "STEP 1 OF 2 · REVIEW WHAT WILL BE INSCRIBED" : "STEP 2 OF 2 · INSCRIBE"}
      </p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 font-mono text-[11px]">
        <dt className="text-muted-foreground">Vessel</dt><dd className="truncate">{frozen?.name}</dd>
        <dt className="text-muted-foreground">Content type</dt><dd>application/json</dd>
        <dt className="text-muted-foreground">Size</dt><dd data-testid="inscribe-size">{(bytes?.length ?? 0).toLocaleString("en-US")} bytes</dd>
        <dt className="text-muted-foreground">Parent</dt><dd>None</dd>
      </dl>
      {changed && <p className="text-[11px] text-primary">You've changed the design since this review. The reviewed version below is what will be inscribed. Cancel and review again to use the new one.</p>}
      {stage === "review" ? (
        <>
          <pre className="max-h-56 overflow-auto border border-border bg-background p-2 font-mono text-[10px] text-accent">{frozen?.text}</pre>
          <p className="text-[11px] text-muted-foreground">
            Inscriptions are permanent and public on Bitcoin and can't be edited or removed. You'll see the fee and sign in your wallet in the next step; nothing is sent until you sign.
          </p>
          <label className="flex items-start gap-2 text-xs">
            <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-0.5 accent-primary" />
            <span>I've checked this blueprint and want these exact bytes inscribed.</span>
          </label>
          <div className="flex gap-2">
            <button type="button" disabled={!ok} onClick={() => setStage("inscribe")}
              className="border border-primary px-3 py-1.5 font-mono text-[11px] text-primary disabled:opacity-40">CONTINUE TO INSCRIBE</button>
            <button type="button" onClick={cancel} className="border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground">CANCEL</button>
          </div>
        </>
      ) : (
        <>
          <ShadowInscriber
            slug="shipyard-blueprint"
            height={0}
            index={0}
            digest={`bw-vessel-1-${(bytes?.length ?? 0)}`}
            initialFile={file}
            artifactLabel="BW-VESSEL-1 BLUEPRINT"
            actionLabel="INSCRIBE BLUEPRINT"
            description="This reviewed blueprint JSON is inscribed exactly as shown and sent to your wallet."
            allowUpload={false}
          />
          <button type="button" onClick={() => setStage("review")} className="border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground">BACK TO REVIEW</button>
        </>
      )}
    </div>
  );
}
