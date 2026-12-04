import { describe, expect, it } from "vitest";
import { ARCHETYPES } from "./shipyard";
import { shipyardRide } from "./shipyard-sail";

const by = (type: string) => ARCHETYPES.find((h) => h.type === type)!;

describe("shipyardRide", () => {
  it("a jet ski is faster and quicker off the line than a carrier-size naval hull", () => {
    const pwc = shipyardRide(by("pwc"));
    const big = shipyardRide({ ...by("naval"), loa: 250, beam: 35 });
    expect(pwc.speed).toBeGreaterThan(big.speed);
    expect(pwc.accel).toBeGreaterThan(big.accel);
    expect(pwc.kind).toBe("water");
  });
  it("ride length follows LOA within playable bounds", () => {
    expect(shipyardRide({ ...by("naval"), loa: 300 }).fit).toBe(40);
    expect(shipyardRide(by("pwc")).fit).toBeGreaterThanOrEqual(2);
  });
});
