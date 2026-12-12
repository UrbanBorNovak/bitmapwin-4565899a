import { afterEach, describe, expect, it, vi } from "vitest";
import { inspectDeployment } from "./brc420.server";
const id = "a".repeat(64) + "i0";
const source = "b".repeat(64) + "i0";
const body = { p: "brc-420", op: "deploy", id: source, name: "Original", max: "100", price: "0.00001" };
afterEach(() => vi.unstubAllGlobals());
function responses(confirmed: boolean) {
  vi.stubGlobal("fetch", vi.fn(async (input: string) => {
    if (input.includes("/status")) return Response.json({ confirmed, block_height: confirmed ? 800000 : undefined });
    if (input.endsWith(source)) return new Response("source", { headers: { "content-type": "model/gltf-binary" } });
    return Response.json(body);
  }));
}
describe("BRC-420 catalogue verification", () => {
  it("requires confirmed Bitcoin deployment transactions", async () => {
    responses(false); await expect(inspectDeployment(id)).rejects.toThrow("must be confirmed");
  });
  it("records only observed payload facts, not mint rights or supply claims", async () => {
    responses(true);
    const row = await inspectDeployment(id);
    expect(row).toMatchObject({ source_id: source, max_supply: 100, price_sats: 1000, source_mime: "model/gltf-binary", block_height: 800000 });
    expect(row).not.toHaveProperty("minted"); expect(row).not.toHaveProperty("royalty_receiver"); expect(row).not.toHaveProperty("canonical");
  });
  it("rejects oversized untrusted deployment bodies", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x".repeat(8193))));
    await expect(inspectDeployment(id)).rejects.toThrow("exceeds 8 KB");
  });
});