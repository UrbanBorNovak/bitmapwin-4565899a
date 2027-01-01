/**
 * Grandstand seats carried into Biternam: the connected wallet's signed seats
 * in Sovereign Grandstands and the Convention Badge tier they add up to.
 * Read from public signed seat records only; no wallet or no seat shows nothing.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { conventionBadgeFn } from "@/lib/sovereign-stand.functions";
import { useWalletSession } from "@/lib/wallet-session";

export function GrandstandBadge({ className = "" }: { className?: string }) {
  const wallet = useWalletSession();
  const address = wallet?.ordinalsAddress ?? null;
  const load = useServerFn(conventionBadgeFn);
  const q = useQuery({
    queryKey: ["convention-badge", address],
    queryFn: () => load({ data: { address: address! } }),
    enabled: Boolean(address),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const seats = q.data?.stands.length ?? 0;
  if (seats === 0) return null;
  return (
    <Link
      to="/stand"
      data-testid="grandstand-badge"
      className={`pointer-events-auto inline-flex max-w-full items-center gap-2 rounded border border-bitcoin/60 bg-background/80 px-2 py-1 font-mono text-[11px] text-bitcoin hover:border-bitcoin ${className}`}
    >
      <span aria-hidden="true">✦</span>
      <span className="truncate" data-no-translate>
        {q.data?.tier ? `${q.data.tier.name} · ` : ""}{seats.toLocaleString("en-US")} GRANDSTAND {seats === 1 ? "SEAT" : "SEATS"}
      </span>
    </Link>
  );
}
