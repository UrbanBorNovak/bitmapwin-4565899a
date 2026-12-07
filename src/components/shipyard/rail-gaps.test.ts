import { describe, expect, it } from "vitest";
import { deckhouseTier, inGap, railGaps, railRuns } from "./ship-frame";
const base = { masts: 0, cb: 0.5, decks: 2, bridgeAt: 0.4 };
describe("railGaps", () => {
  it("carriers carry no deck-edge rail", () => expect(railGaps({ ...base, type: "naval", loa: 300, beam: 40 })).toEqual([[0, 1]]));
  it("naval helideck is open aft but bow is railed", () => {
    const g = railGaps({ ...base, type: "naval", loa: 150, beam: 18 });
    expect(inGap(0.1, g)).toBe(true); expect(inGap(0.5, g)).toBe(false);
  });
  it("fishing stern working deck is open", () => expect(inGap(0.13, railGaps({ ...base, type: "fishing" }))).toBe(true));
  it("merchant rails run the whole deck", () => expect(railGaps({ ...base, type: "merchant" })).toEqual([]));
});

const frame = { L: 30, B: 8, D: 3, T: 2, s: 0.15, hb: (u: number) => 1 - u * 0.7 };
describe("deckhouse clearance", () => {
  it("rails exclude the full deckhouse with exact grounded boundary stations", () => {
    const h = { ...base, type: "cruise" };
    const tier = deckhouseTier(frame, h);
    const runs = railRuns(frame, h);
    expect(runs).toHaveLength(2);
    for (const run of runs) for (const u of run) expect(u < tier.from || u > tier.to).toBe(true);
    expect(runs[0]?.at(-1)).toBeCloseTo(tier.from - 0.025);
    expect(runs[1]?.[0]).toBeCloseTo(tier.to + 0.025);
  });
  it("all tier widths stay inside the narrowing weather deck", () => {
    for (let i = 0; i < 5; i++) {
      const tier = deckhouseTier(frame, { ...base, type: "cruise", bridgeAt: 0.6 }, i);
      for (let n = 0; n <= 64; n++) expect(tier.width * 1.02).toBeLessThan(frame.B * frame.hb(tier.from + (tier.to - tier.from) * n / 64));
    }
  });
  it("carrier draws no weather deck posts or wires", () => expect(railRuns(frame, { ...base, type: "naval", loa: 300, beam: 40 })).toEqual([]));
});
