import { describe, expect, it } from "vitest";
import { isValidFind } from "./explore-finds";
import { atlasPlace } from "./atlas-places";

describe("isValidFind", () => {
  it("accepts a real atlas district slug and rejects made-up ones", () => {
    expect(isValidFind("districts", atlasPlace(840_000).slug)).toBe(true);
    expect(isValidFind("districts", "not-a-district")).toBe(false);
  });
  it("rejects malformed ruin keys", () => {
    expect(isValidFind("ruins", "abc")).toBe(false);
    expect(isValidFind("ruins", "1:2:3")).toBe(false);
  });
});
