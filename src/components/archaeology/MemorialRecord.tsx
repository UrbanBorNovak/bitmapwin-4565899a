import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MEMORIAL, fetchMemorialStatus, memorialPortraitUrl } from "@/lib/memorial";
import { MEMORIAL_STATUE_ID } from "@/lib/memorial-statue";

/**
 * IN MEMORIAM record: chain facts (read live) kept apart from the attributed
 * account of her life. The portrait appears only once the inscription is mined.
 */
export function MemorialRecord() {
  const { data: status } = useQuery({
    queryKey: ["memorial-status", MEMORIAL.txid],
    queryFn: fetchMemorialStatus,
    staleTime: 60_000,
    refetchInterval: (query) => (query.state.data?.state === "confirmed" ? false : 120_000),
  });
  const portrait = status ? memorialPortraitUrl(status) : null;
  const state = status?.state ?? "unknown";

  return (
    <section className="mt-12" aria-labelledby="memorial-title">
      <p className="label text-bitcoin">IN MEMORIAM</p>
      <h2 id="memorial-title" className="display mt-2 text-xl md:text-2xl" data-no-translate>
        {MEMORIAL.name} · {MEMORIAL.years}
      </h2>
      <div className="mt-6 grid gap-px border border-border bg-border md:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
        <div className="flex items-center justify-center bg-card p-4">
          {portrait ? (
            <img
              src={portrait}
              alt="Portrait of Milica Tešić, inscribed on Bitcoin"
              width={MEMORIAL.width}
              height={MEMORIAL.height}
              loading="lazy"
              className="h-auto w-full max-w-[220px] border border-border"
            />
          ) : (
            <div
              className="flex w-full max-w-[220px] items-center justify-center border border-border bg-background p-4 text-center"
              style={{ aspectRatio: `${MEMORIAL.width} / ${MEMORIAL.height}` }}
            >
              <p className="font-mono text-[10px] leading-relaxed text-muted-foreground">
                THE PORTRAIT APPEARS HERE ONCE BITCOIN CONFIRMS THE INSCRIPTION.
              </p>
            </div>
          )}
        </div>
        <div className="grid gap-px bg-border">
          <div className="bg-card p-4">
            <p className="label text-signal">CHAIN FACTS · READ LIVE</p>
            <p className="mt-2 font-mono text-[11px] text-foreground">
              {state === "confirmed" && status?.state === "confirmed"
                ? `CONFIRMED IN BLOCK ${status.blockHeight.toLocaleString("en-US")}${status.minedAt ? ` · ${new Date(status.minedAt * 1000).toUTCString()}` : ""}`
                : state === "pending"
                  ? "WAITING IN THE MEMPOOL — NOT YET CONFIRMED"
                  : "CONFIRMATION STATUS UNAVAILABLE RIGHT NOW"}
            </p>
            <p className="mt-2 break-all font-mono text-[10px] text-muted-foreground">INSCRIPTION {MEMORIAL.inscription}</p>
            <p className="mt-1 font-mono text-[10px] text-muted-foreground">
              {MEMORIAL.contentType.toUpperCase()} · {MEMORIAL.bytes.toLocaleString("en-US")} BYTES · {MEMORIAL.width} × {MEMORIAL.height}
            </p>
          </div>
          <div className="bg-card p-4">
            <p className="label text-muted-foreground">ATTRIBUTED NOTE · REPORTED BY SERBIAN MEDIA, NOT CHAIN PROOF</p>
            <p className="mt-2 max-w-3xl font-mono text-[11px] leading-relaxed text-muted-foreground">
              Milica Tešić, a major of the Serbian Gendarmerie, died in the explosion in Barič in December 2026 while shielding her two sons with her own body. Both boys survived. Her portrait is inscribed on Bitcoin so that it stays.
            </p>
            <blockquote className="mt-3 border-l-2 border-bitcoin pl-3">
              <p className="font-mono text-[12px] italic text-foreground" lang="sr" data-no-translate>„{MEMORIAL.tributeSr}“</p>
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">“{MEMORIAL.tributeEn}”</p>
            </blockquote>
            <p className="mt-3 max-w-3xl font-mono text-[11px] leading-relaxed text-muted-foreground">
              Her statue is set on {MEMORIAL.block}.BITMAP. Block {MEMORIAL.block.toLocaleString("en-US")} carries the header time {new Date(MEMORIAL.blockTime * 1000).toUTCString()} (03:04 in Belgrade), the first block after the hour the explosions were reported, around 3 in the morning of 12 December 2026. The block time is chain fact; tying it to that night is our choice, and the statue itself is not inscribed.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a href={`https://ordinals.com/tx/${MEMORIAL.txid}`} target="_blank" rel="noreferrer" className="btn-term-ghost">VIEW ON ORDINALS.COM ↗</a>
              <Link to="/oasis" className="btn-term-ghost">VISIT THE MEMORIAL IN THE OASIS →</Link>
              <Link to="/forge" search={{ height: MEMORIAL.block, piece: MEMORIAL_STATUE_ID }} className="btn-term-ghost" data-testid="memorial-statue-link">SEE HER STATUE ON {MEMORIAL.block}.BITMAP →</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
