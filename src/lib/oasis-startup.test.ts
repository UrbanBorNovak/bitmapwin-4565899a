import { describe, expect, it } from "vitest";
import { oasisSpawnHeight } from "./oasis-startup";

describe("Oasis immediate placement", () => {
  it("enters a linked BITMAP before the chain tip arrives", () => {
    expect(oasisSpawnHeight(367613, 0)).toBe(367613);
    expect(oasisSpawnHeight(0, 0)).toBe(0);
  });
  it("keeps ordinary visits on the saved-pose path", () => {
    expect(oasisSpawnHeight(undefined, 0)).toBeNull();
  });
  it("rejects known unmined or out-of-map links", () => {
    expect(oasisSpawnHeight(978001, 978000)).toBeNull();
    expect(oasisSpawnHeight(1000000, 0)).toBeNull();
    expect(oasisSpawnHeight(-1, 0)).toBeNull();
  });
});