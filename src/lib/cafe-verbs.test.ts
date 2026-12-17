import { describe, expect, it } from "vitest";
import { resolveCafeVerb } from "./cafe-verbs";

const base = { held: [], distracted: false, item: null };

describe("Bit-Café rules", () => {
  it("guests can talk to Urban without distracting the droid or holding an item", () => {
    expect(resolveCafeVerb("talk", "urban", base).effect).toBe("urban-talk");
    expect(resolveCafeVerb("talk", "urban", { ...base, distracted: true }).effect).toBe("urban-talk");
  });
  it("looking at Urban never advances a quest or awards an item", () => {
    expect(resolveCafeVerb("look", "urban", base).effect).toBeNull();
    expect(resolveCafeVerb("pickup", "urban", base).effect).toBeNull();
    expect(resolveCafeVerb("use", "urban", { ...base, held: ["coin"], item: "coin" }).effect).toBeNull();
  });
  it("droid blocks dev9 until distracted", () => {
    expect(resolveCafeVerb("talk", "dev9", base).effect).toBeNull();
    expect(resolveCafeVerb("talk", "dev9", { ...base, distracted: true }).effect).toBe("talk");
  });
  it("token in jukebox distracts the droid", () => {
    expect(resolveCafeVerb("use", "jukebox", { held: ["coin"], distracted: false, item: "coin" }).effect).toBe("distract");
  });
  it("opening the VIP hatch triggers the trapdoor", () => {
    expect(resolveCafeVerb("open", "hatch", base).effect).toBe("trapdoor");
  });
});
