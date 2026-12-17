import { describe, expect, it } from "vitest";
import { CARD_SIZE, RECIPES, cardPunches, isUnlocked, nextUnlock } from "./cafe-club";
import { codeMatches, dailyCode } from "./cafe-club.server";

describe("cafe club", () => {
  it("house list is open, vault needs stamps, black book needs a full card", () => {
    const at = (id: string) => RECIPES.find((r) => r.id === id)!;
    expect(isUnlocked(at("negroni"), 0)).toBe(true);
    expect(isUnlocked(at("martinez"), 2)).toBe(false);
    expect(isUnlocked(at("martinez"), 3)).toBe(true);
    expect(isUnlocked(at("vieux-carre"), CARD_SIZE - 1)).toBe(false);
    expect(isUnlocked(at("vieux-carre"), CARD_SIZE)).toBe(true);
    expect(nextUnlock(CARD_SIZE)).toBeNull();
    expect(cardPunches(12)).toBe(CARD_SIZE);
  });
  it("daily code changes by day and only today's code matches", () => {
    const a = dailyCode("2026-12-14", "s"), b = dailyCode("2026-12-15", "s");
    expect(a).toHaveLength(6);
    expect(a).not.toBe(b);
    expect(codeMatches(a.toLowerCase(), "2026-12-14", "s")).toBe(true);
    expect(codeMatches(b, "2026-12-14", "s")).toBe(false);
  });
  it("the owner's cinnamon tequila opens at five stamps, not before", () => {
    const pour = RECIPES.find((r) => r.id === "made-urban");
    expect(pour).toBeDefined();
    if (!pour) throw new Error("Signature pour missing");
    expect(isUnlocked(pour, 4)).toBe(false);
    expect(isUnlocked(pour, 5)).toBe(true);
    expect(isUnlocked(pour, CARD_SIZE)).toBe(true);
    expect(nextUnlock(3)?.id).toBe("made-urban");
  });
});
