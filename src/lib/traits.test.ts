import { describe, expect, it } from "vitest";
import { ALL_OFFICIAL_TRAITS, filterOfficialTraits, hasTrait, heightTraitQuery, officialTrait, traitsOf } from "./traits";

describe("pure height traits", () => {
  it("subsidy era boundaries", () => {
    expect(hasTrait(209_999, "era-1")).toBe(true);
    expect(hasTrait(210_000, "era-2")).toBe(true);
    expect(hasTrait(210_000, "era-1")).toBe(false);
    expect(hasTrait(839_999, "era-4")).toBe(true);
    expect(hasTrait(840_000, "era-5")).toBe(true);
  });
  it("perfect squares and cubes", () => {
    expect(hasTrait(640_000, "perfect-square")).toBe(true);
    expect(hasTrait(640_001, "perfect-square")).toBe(false);
    expect(hasTrait(729_000, "perfect-cube")).toBe(true);
    expect(hasTrait(0, "perfect-square")).toBe(false);
  });
  it("memetic heights", () => {
    expect(hasTrait(69_420, "memetic")).toBe(true);
    expect(hasTrait(69_421, "memetic")).toBe(false);
  });
  it("soft fork activations", () => {
    expect(hasTrait(709_632, "taproot-activation")).toBe(true);
    expect(hasTrait(481_824, "segwit-activation")).toBe(true);
    expect(hasTrait(419_328, "csv-activation")).toBe(true);
    expect(hasTrait(227_931, "bip34-activation")).toBe(true);
  });
  it("index query matches the rule", () => {
    expect(heightTraitQuery("era-3", 1e6)).toEqual({ from: 420_000, to: 629_999 });
    const sq = heightTraitQuery("perfect-cube", 1_000_000) as { heights: number[] };
    expect(sq.heights).toContain(729_000);
    expect(sq.heights.length).toBe(100);
  });
});

describe("supported exact-count punk traits", () => {
  it.each([10, 13, 17, 21, 26, 43])("enables %itx without inferring it from height", (count) => {
    const id = `${count}tx-perfect-punk`;
    expect(officialTrait(id)?.supported).toBe(true);
    expect(heightTraitQuery(id, 839_999)).toBeNull();
    expect(traitsOf(count).some((trait) => trait.id === id)).toBe(false);
  });
  it("keeps unproven shape traits unsupported", () => {
    for (const id of ["pristine-punk", "standard-punk", "wide-neck-punk", "grid-punk", "community-punk"]) {
      expect(officialTrait(id)?.supported).toBe(false);
    }
    expect(officialTrait("11tx-perfect-punk")).toBeNull();
  });
});

describe("trait index filters", () => {
  it("all includes the complete catalogue", () => {
    expect(filterOfficialTraits("all", "all")).toEqual(ALL_OFFICIAL_TRAITS);
  });
  it("indexed includes supported punks and excludes pending traits", () => {
    const ids = filterOfficialTraits("indexed", "all").map((trait) => trait.id);
    expect(ids).toContain("10tx-perfect-punk");
    expect(ids).not.toContain("grid-punk");
    expect(filterOfficialTraits("indexed", "all").every((trait) => trait.supported)).toBe(true);
  });
  it("pending includes unproven traits only", () => {
    const rows = filterOfficialTraits("pending", "all");
    expect(rows.map((trait) => trait.id)).toContain("grid-punk");
    expect(rows.map((trait) => trait.id)).not.toContain("10tx-perfect-punk");
    expect(rows.every((trait) => !trait.supported)).toBe(true);
  });
  it("combines status and category", () => {
    const rows = filterOfficialTraits("pending", "data");
    expect(rows.map((trait) => trait.id)).toContain("grid-punk");
    expect(rows.map((trait) => trait.id)).not.toContain("ross-ulbricht");
    expect(rows.every((trait) => trait.group === "data" && !trait.supported)).toBe(true);
  });
  it("can return an empty category without hiding other categories", () => {
    expect(filterOfficialTraits("pending", "era")).toEqual([]);
    expect(filterOfficialTraits("indexed", "era").length).toBe(5);
  });
});

describe("artforz early-miner trait", () => {
  it("stays pending until a published dataset exists", () => {
    expect(officialTrait("artforz")?.supported).toBe(false);
    expect(traitsOf(30250).some((t) => (t.id as string) === "artforz")).toBe(false);
  });
});
