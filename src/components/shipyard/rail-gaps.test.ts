import { describe, expect, it } from "vitest";
import { inGap, railGaps } from "./ship-frame";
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
