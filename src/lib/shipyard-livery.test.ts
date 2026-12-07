import { describe, expect, it } from "vitest";
import { effectivePlacement, normalizeLivery } from "./shipyard-livery";
import { ARCHETYPES, blueprintJson, parseBlueprint } from "./shipyard";

const ID = "a8969c56bfd4f5d541513af3e97567f060299845d4764ea9796e1abd5413f0a7i0";

describe("shipyard livery", () => {
  it("accepts only real inscription ids", () => {
    expect(normalizeLivery({ inscriptionId: ID, placement: "sail" })).toEqual({ inscriptionId: ID, placement: "sail" });
    expect(normalizeLivery({ inscriptionId: "nope", placement: "sail" })).toBeNull();
  });
  it("falls back when the vessel lacks the chosen spot", () => {
    expect(effectivePlacement("sail", { masts: 0, decks: 2, loa: 50, beam: 9 })).toBe("bow");
    expect(effectivePlacement("bridge", { masts: 0, decks: 3, type: "naval", loa: 300, beam: 40 })).toBe("flightdeck");
    expect(effectivePlacement("sail", { masts: 2, decks: 1, loa: 50, beam: 9 })).toBe("sail");
    expect(effectivePlacement("sail", { masts: 1, decks: 3, type: "naval", loa: 120, beam: 16 })).toBe("bridge");
  });
  it("round-trips through BW-VESSEL-1", () => {
    const base = ARCHETYPES[0]!;
    const j = blueprintJson({ ...base, livery: { inscriptionId: ID, placement: "bridge" } });
    expect(j.livery).toEqual({ inscription_id: ID, placement: "bridge" });
    expect(parseBlueprint(JSON.stringify(j))?.livery).toEqual({ inscriptionId: ID, placement: "bridge" });
    expect(parseBlueprint(JSON.stringify(blueprintJson(base)))?.livery).toBeUndefined();
  });
});
