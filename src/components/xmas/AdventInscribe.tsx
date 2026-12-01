import { useEffect, useMemo, useRef, useState } from "react";
import { ShadowInscriber } from "@/components/territory/ShadowInscriber";
import { adventImageUrl } from "@/lib/advent";
import { MASTER_PARENT_ID, MASTER_PARENT_NUMBER } from "@/lib/collection-parent";

type Px = { x: number; y: number; c: string; z: number };

/** Reads the PNG's real pixels so the voxel relief is drawn from the exact bytes that get inscribed. */
function usePixels(url: string) {
  const [px, setPx] = useState<Px[]>([]);
  useEffect(() => {
    let live = true;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const out: Px[] = [];
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i + 3]! < 40) continue;
        const r = d[i]!, g = d[i + 1]!, b = d[i + 2]!;
        out.push({ x, y, c: `rgb(${r},${g},${b})`, z: Math.round(((r * 0.3 + g * 0.59 + b * 0.11) / 255) * 18) + 4 });
      }
      if (live) setPx(out);
    };
    img.src = url;
    return () => { live = false; };
  }, [url]);
  return px;
}

/** A door's 16×16 winter pixel PNG, shown as a frost relic and inscribed as a child of the BITMAPWIN master. */
export function AdventInscribe({ day, motif }: { day: number; motif: string }) {
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [show, setShow] = useState(false);
  const [voxel, setVoxel] = useState(true);
  const [tilt, setTilt] = useState({ x: -18, y: 24 });
  const stage = useRef<HTMLDivElement>(null);
  const url = adventImageUrl(day);
  const px = usePixels(url);
  const file = useMemo(() => (bytes ? { type: "image/png", bytes } : undefined), [bytes]);
  useEffect(() => {
    let live = true;
    fetch(url).then((r) => r.arrayBuffer()).then((b) => { if (live) setBytes(new Uint8Array(b)); }).catch(() => {});
    return () => { live = false; };
  }, [url]);

  const onMove = (e: React.PointerEvent) => {
    const el = stage.current; if (!el) return;
    const fx = e.nativeEvent.offsetX / Math.max(1, el.offsetWidth), fy = e.nativeEvent.offsetY / Math.max(1, el.offsetHeight);
    setTilt({ x: (0.5 - fy) * 50, y: (fx - 0.5) * 60 });
  };
  const cell = 11;

  return (
    <div className="mt-4 grid gap-5 md:grid-cols-[auto_minmax(0,1fr)]">
      <div className="space-y-2">
        <div
          ref={stage}
          onPointerMove={onMove}
          onPointerLeave={() => setTilt({ x: -18, y: 24 })}
          className="relative grid h-64 w-64 place-items-center overflow-hidden border border-signal/40 bg-[radial-gradient(circle_at_50%_35%,hsl(195_80%_30%/.45),transparent_70%)] shadow-[0_0_40px_hsl(195_90%_60%/.18)_inset]"
          style={{ perspective: 700 }}
        >
          <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent_0_3px,hsl(195_90%_70%/.05)_3px_4px)]" />
          {voxel && px.length ? (
            <div
              className="relative transition-transform duration-150 ease-out"
              style={{ width: cell * 16, height: cell * 16, transformStyle: "preserve-3d", transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
            >
              {px.map((p, i) => (
                <div
                  key={i}
                  className="advent-voxel absolute"
                  style={{
                    left: p.x * cell, top: p.y * cell, width: cell, height: cell,
                    background: p.c,
                    boxShadow: `0 0 0 0.5px rgb(0 0 0 / .35) inset, 0 0 ${p.z / 3}px ${p.c}`,
                    transform: `translateZ(${p.z}px)`,
                    animationDelay: `${(p.x + p.y) * 22}ms`,
                  }}
                />
              ))}
            </div>
          ) : (
            <img src={url} alt={`Day ${day} pixel art: ${motif}`} width={16} height={16} className="h-44 w-44 [image-rendering:pixelated] drop-shadow-[0_0_14px_hsl(195_90%_70%/.5)]" />
          )}
          <span className="pointer-events-none absolute left-2 top-2 text-[9px] tracking-widest text-signal/80">❄ FROST RELIC · {String(day).padStart(2, "0")}/24</span>
          <span className="pointer-events-none absolute bottom-2 right-2 text-[9px] tracking-widest text-muted-foreground">{px.length} PIXELS</span>
        </div>
        <div className="flex gap-2 text-[10px]">
          <button className={`btn-term ${voxel ? "text-signal" : ""}`} aria-pressed={voxel} onClick={() => setVoxel(true)}>[ VOXEL ]</button>
          <button className={`btn-term ${!voxel ? "text-signal" : ""}`} aria-pressed={!voxel} onClick={() => setVoxel(false)}>[ FLAT ]</button>
        </div>
      </div>

      <div className="min-w-0 space-y-3">
        <p className="text-xs tracking-widest text-signal">DAY {day} PIXEL · {motif.toUpperCase()}</p>
        <p className="text-xs text-muted-foreground font-sans">
          A 16×16 PNG{bytes ? ` · ${bytes.length.toLocaleString("en-US")} bytes` : ""}. The relief above is raised from these exact pixels: brighter pixels stand taller. Move over it to turn it.
        </p>
        <div className="border border-primary/40 bg-primary/5 p-3 text-xs">
          <p className="tracking-widest text-primary">⛓ CHILD OF THE BITMAPWIN MASTER</p>
          <p className="mt-1 font-sans text-muted-foreground">
            Inscribed with parent{" "}
            <a className="text-signal underline-offset-2 hover:underline" href={`https://ordinals.com/inscription/${MASTER_PARENT_ID}`} target="_blank" rel="noreferrer">
              #{MASTER_PARENT_NUMBER.toLocaleString("en-US")}
            </a>
            , so explorers list it inside the collection. The parent is checked live before you pay and is returned in the same transaction.
          </p>
        </div>
        {!show ? (
          <button className="btn-term" disabled={!bytes} onClick={() => setShow(true)}>[ INSCRIBE THIS PIXEL ]</button>
        ) : bytes ? (
          <ShadowInscriber
            slug={`advent-${day}`}
            height={0}
            index={day}
            digest={`advent-2026-day-${day}-child`}
            initialFile={file}
            artifactLabel={`ADVENT DAY ${day}`}
            actionLabel="INSCRIBE PIXEL"
            description="This exact PNG is inscribed as a child of the BITMAPWIN master collection and sent to your wallet."
            allowUpload={false}
            collectionParentOnly
          />
        ) : null}
      </div>
    </div>
  );
}
