// Editorial release stages, not uptime, security audits or on-chain proof.
export type Maturity = "live" | "beta" | "labs";
export type MaturityFilter = "all" | Maturity;
export const MATURITY_TIERS = ["live", "beta", "labs"] as const;
export const MATURITY_INFO = {
  live: { label: "Live", description: "Available today; individual limitations still apply." },
  beta: { label: "Beta", description: "Available, with features and formats still evolving." },
  labs: { label: "Labs", description: "Experimental research; local or testnet restrictions may apply." },
} as const;

const STAGES: Record<string, Maturity> = {};
for (const path of [
  "/oasis", "/marketplace", "/traits", "/shipyard", "/mining", "/valuation", "/slab", "/passport",
  "/my-land", "/ownership", "/world-stats", "/archaeology", "/history", "/collections", "/builds", "/builders",
  "/cities", "/explore", "/ranks", "/church", "/milestone", "/clips", "/avatars", "/codex", "/stream",
  "/tools", "/about", "/land-101", "/guardians-guide", "/play-guide", "/docs", "/sdk", "/download",
  "/guardians", "/inventory", "/wallet", "/map", "/bitmap", "/character",
]) STAGES[path] = "live";
for (const path of [
  "/forge", "/extenders", "/extend", "/experiences", "/studio", "/guardian-studio", "/mint", "/breed",
  "/bounties", "/bulk", "/barter", "/co-forge", "/tiny-studio", "/store-kit", "/toon", "/watch", "/play",
  "/biternam", "/bitchat", "/puzzle", "/stand", "/xmas", "/drive", "/command", "/leases", "/bot", "/registry",
]) STAGES[path] = "beta";
for (const path of ["/labs/l2-bridge", "/shord", "/soft-stake", "/docs/agents", "/matter", "/sdk-playground", "/dev-tools"])
  STAGES[path] = "labs";

export function maturityFor(to: string): Maturity | null {
  if (/^https?:\/\//.test(to)) return null; // External publishers own their release claims.
  return STAGES[to] ?? "labs"; // Unreviewed internal entries never silently claim Live.
}

export function matchesMaturity(to: string, filter: MaturityFilter): boolean {
  return filter === "all" || maturityFor(to) === filter;
}

export function maturityCounts<T extends { to: string }>(items: readonly T[]) {
  return {
    all: items.length,
    live: items.filter((item) => matchesMaturity(item.to, "live")).length,
    beta: items.filter((item) => matchesMaturity(item.to, "beta")).length,
    labs: items.filter((item) => matchesMaturity(item.to, "labs")).length,
  };
}