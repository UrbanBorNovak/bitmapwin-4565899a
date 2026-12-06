import { describe, expect, it } from "vitest";
import { LABS, MORE_GROUPS } from "./site-directory";
import { matchesMaturity, maturityCounts, maturityFor } from "./site-maturity";

describe("editorial directory maturity", () => {
  it("keeps Oasis, Marketplace, Traits and Shipyard Live", () => {
    for (const to of ["/oasis", "/marketplace", "/traits", "/shipyard"]) expect(maturityFor(to)).toBe("live");
  });
  it("marks evolving creation and testnet bounties Beta", () => {
    for (const to of ["/forge", "/extenders", "/bounties", "/co-forge", "/bulk", "/barter"]) expect(maturityFor(to)).toBe("beta");
  });
  it("marks local bridges, shielded tooling and agent research Labs", () => {
    for (const to of ["/labs/l2-bridge", "/shord", "/soft-stake", "/docs/agents", "/matter", "/sdk-playground"]) expect(maturityFor(to)).toBe("labs");
  });
  it("does not classify external publishers or silently label unknown internal tools Live", () => {
    expect(maturityFor("https://bitmap.center")).toBeNull();
    expect(matchesMaturity("https://bitmap.center", "live")).toBe(false);
    expect(matchesMaturity("https://bitmap.center", "all")).toBe(true);
    expect(maturityFor("/not-reviewed")).toBe("labs");
  });
  it("filters editorial maturity independently of the legacy Labs category", () => {
    const live = LABS.filter((item) => matchesMaturity(item.to, "live"));
    expect(live.map((item) => item.to)).toContain("/traits");
    expect(live.map((item) => item.to)).not.toContain("/shord");
    expect(LABS.filter((item) => matchesMaturity(item.to, "beta")).map((item) => item.to)).toContain("/bounties");
  });
  it("counts the candidate set only and supports empty combinations", () => {
    const candidates = [{ to: "/shipyard" }, { to: "/forge" }, { to: "/shord" }];
    expect(maturityCounts(candidates)).toEqual({ all: 3, live: 1, beta: 1, labs: 1 });
    expect(maturityCounts([])).toEqual({ all: 0, live: 0, beta: 0, labs: 0 });
    const guides = MORE_GROUPS.find((group) => group.id === "guides")?.items ?? [];
    expect(guides.length).toBe(5);
    expect(guides.filter((item) => matchesMaturity(item.to, "labs"))).toEqual([]);
  });
});