import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ImageIcon, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { driveContentsFn, type DriveFile } from "@/lib/block-drive.functions";
import { effectivePlacement, isInscriptionId, LIVERY_PLACEMENTS, liveryUrl, type LiveryPlacement } from "@/lib/shipyard-livery";
import type { Hull, Livery } from "@/lib/shipyard";

const isImage = (f: DriveFile) => (f.contentType ?? "").startsWith("image/");

/** Pick one image inscription (found on a BITMAP or pasted) and where it is painted on the vessel. */
export function LiveryPanel({ hull, onChange }: { hull: Hull; onChange: (livery: Livery | undefined) => void }) {
  const [height, setHeight] = useState(hull.seed !== null ? String(hull.seed) : "");
  const [paste, setPaste] = useState("");
  const list = useServerFn(driveContentsFn);
  const find = useMutation({ mutationFn: (h: number) => list({ data: { height: h } }) });
  const placement: LiveryPlacement = hull.livery?.placement ?? (hull.masts > 0 ? "sail" : "bow");
  const shown = hull.livery ? effectivePlacement(hull.livery.placement, hull) : null;
  const pick = (id: string) => onChange({ inscriptionId: id.trim().toLowerCase(), placement });
  const images = find.data?.ok ? [...find.data.files, ...find.data.children].filter(isImage) : [];
  const search = () => {
    const h = Number(height.replace(/[,\s]/g, ""));
    if (Number.isInteger(h) && h >= 0) find.mutate(h);
  };

  return (
    <section className="space-y-3 border border-border bg-card/40 p-4" data-testid="livery-panel">
      <div>
        <p className="font-mono text-[10px] tracking-widest text-muted-foreground">BLOCK ART · LIVERY & DECALS</p>
        <p className="text-sm text-muted-foreground">Paint a real image inscription onto your boat. The picture loads live from Bitcoin; it changes the look only, never the sums.</p>
      </div>

      <details className="border border-border bg-background/60 p-3" data-testid="livery-guide">
        <summary className="cursor-pointer font-mono text-[10px] tracking-widest text-muted-foreground">HOW IT WORKS · 3 STEPS</summary>
        <ol className="mt-2 space-y-2 text-sm">
          <li><span className="font-semibold">1. Find art.</span> <span className="text-muted-foreground">Type a block height and press Find images to see the pictures inscribed on that BITMAP, or paste any image inscription ID (it ends in i0, i1…) and press Use.</span></li>
          <li><span className="font-semibold">2. Place it.</span> <span className="text-muted-foreground">Tap a picture, then pick Sail, Flight Deck, Bow or Bridge. If your boat has no such spot, the art moves to the closest one and this panel tells you where.</span></li>
          <li><span className="font-semibold">3. Save it.</span> <span className="text-muted-foreground">Download or inscribe the blueprint. Only the inscription ID and spot are saved, so anyone opening it sees the same on-chain picture.</span></li>
        </ol>
      </details>

      <div className="grid gap-4 @min-[48rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-2">
          <label className="font-mono text-[10px] tracking-widest text-muted-foreground" htmlFor="livery-height">IMAGES ON A BITMAP</label>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <Input id="livery-height" inputMode="numeric" placeholder="Block height, e.g. 840000" value={height} onChange={(e) => setHeight(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} />
            <Button variant="outline" onClick={search} disabled={find.isPending}><Search className="size-4" /> {find.isPending ? "Looking…" : "Find images"}</Button>
          </div>
          {find.data && !find.data.ok && <p className="text-xs text-destructive">{find.data.error}</p>}
          {find.isError && <p className="text-xs text-destructive">The chain source didn't answer. Try again in a moment.</p>}
          {find.data?.ok && images.length === 0 && <p className="text-xs text-muted-foreground">No image inscriptions on {find.data.height}.bitmap yet. Paste any image inscription ID instead.</p>}
          {images.length > 0 && (
            <ul className="grid grid-cols-4 gap-2 @min-[30rem]:grid-cols-6" aria-label="Image inscriptions on this BITMAP">
              {images.map((f) => (
                <li key={f.id}>
                  <button type="button" onClick={() => pick(f.id)} aria-pressed={hull.livery?.inscriptionId === f.id} title={f.number !== null ? `Inscription #${f.number.toLocaleString("en-US")}` : f.id}
                    className={`block aspect-square w-full overflow-hidden border-2 bg-background ${hull.livery?.inscriptionId === f.id ? "border-primary" : "border-border hover:border-foreground"}`}>
                    <img src={liveryUrl(f.id)} alt={f.number !== null ? `Inscription #${f.number.toLocaleString("en-US")}` : "Image inscription"} loading="lazy" className="size-full object-contain [image-rendering:pixelated]" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label className="block pt-1 font-mono text-[10px] tracking-widest text-muted-foreground" htmlFor="livery-paste">OR PASTE AN INSCRIPTION ID</label>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <Input id="livery-paste" placeholder="…i0" value={paste} onChange={(e) => setPaste(e.target.value)} className="font-mono text-xs" />
            <Button variant="outline" disabled={!isInscriptionId(paste)} onClick={() => { pick(paste); setPaste(""); }}>Use</Button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="font-mono text-[10px] tracking-widest text-muted-foreground">WHERE IT GOES</p>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Livery placement">
            {LIVERY_PLACEMENTS.map((p) => (
              <button key={p.id} type="button" aria-pressed={placement === p.id} disabled={!hull.livery}
                onClick={() => hull.livery && onChange({ ...hull.livery, placement: p.id })}
                className={`min-h-9 border-2 px-3 font-mono text-[10px] tracking-widest disabled:opacity-50 ${placement === p.id ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground"}`}>
                {p.label}
              </button>
            ))}
          </div>
          {hull.livery ? (
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border border-border bg-background/60 p-2">
              <img src={liveryUrl(hull.livery.inscriptionId)} alt="Chosen livery" className="size-14 shrink-0 border border-border object-contain [image-rendering:pixelated]" />
              <div className="min-w-0">
                <p className="truncate font-mono text-[10px] text-muted-foreground">{hull.livery.inscriptionId}</p>
                {shown !== hull.livery.placement && <p className="text-xs text-primary">This boat has no {LIVERY_PLACEMENTS.find((p) => p.id === hull.livery?.placement)?.label.toLowerCase()} — shown on the {LIVERY_PLACEMENTS.find((p) => p.id === shown)?.label.toLowerCase()} instead.</p>}
              </div>
              <Button size="sm" variant="outline" onClick={() => onChange(undefined)} aria-label="Remove livery"><X className="size-4" /></Button>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-xs text-muted-foreground"><ImageIcon className="size-4 shrink-0" /> Pick an image first, then choose where it goes.</p>
          )}
          <p className="text-xs text-muted-foreground">Saved in the blueprint as the inscription ID, so the inscribed blueprint points at the same on-chain art.</p>
        </div>
      </div>
    </section>
  );
}
