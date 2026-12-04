import { describe, expect, it } from "vitest";
import { tipTest } from "./shipyard-simple";
import type { Hydrostatics } from "./shipyard";

const hs = (gm: number, freeboard = 2, kb = 1) => ({ gm, freeboard, kb } as Hydrostatics);
describe("tipTest", () => {
  it("says a negative GM tips over", () => expect(tipTest(hs(-0.1)).tone).toBe("bad"));
  it("says a GM below 0.15 m is wobbly", () => expect(tipTest(hs(0.1)).tone).toBe("warn"));
  it("says a healthy GM is steady", () => expect(tipTest(hs(1)).tone).toBe("good"));
});
