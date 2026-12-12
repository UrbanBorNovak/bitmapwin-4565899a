import { describe, expect, it } from "vitest";
import { btcDecimalToSats, parseBrc420Deploy, brc420MintBody, mintAvailability } from "./brc420";
const id = "a".repeat(64) + "i0";
const deploy = { p: "brc-420", op: "deploy", id, name: "Creator asset", max: "100", price: "0.00001" };
describe("original BRC-420 payloads", () => {
  it("preserves the requested deploy fields and 100-copy supply", () => { expect(parseBrc420Deploy(deploy)).toEqual(deploy); expect(btcDecimalToSats(deploy.price)).toBe(1000); });
  it("enforces the original 420-sat royalty minimum", () => { expect(btcDecimalToSats("0.00000420")).toBe(420); expect(() => parseBrc420Deploy({ ...deploy, price: "0.00000419" })).toThrow(); });
  it("rejects fractional or zero maximum supply", () => { for (const max of ["0", "1.5", "-1", "1e2"]) expect(() => parseBrc420Deploy({ ...deploy, max })).toThrow(); });
  it("rejects floating point or sub-sat price representations", () => { for (const price of ["1e-5", "0.000000001", "NaN"]) expect(() => btcDecimalToSats(price)).toThrow(); });
  it("limits collection names to 128 characters", () => { expect(() => parseBrc420Deploy({ ...deploy, name: "x".repeat(129) })).toThrow(); expect(parseBrc420Deploy({ ...deploy, name: "x".repeat(128) }).name.length).toBe(128); });
  it("mints the original recursive path, not invented mint JSON", () => { expect(brc420MintBody(id)).toBe(`/content/${id}`); expect(() => brc420MintBody("https://example.com")).toThrow(); });
  it("never enables paid mints from an observed catalogue", () => { expect(mintAvailability().enabled).toBe(false); });
});