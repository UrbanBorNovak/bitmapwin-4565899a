import { afterEach, describe, expect, it, vi } from "vitest";
import { rolldown } from "rolldown";
import { fileURLToPath } from "node:url";

const originalLoad = vi.hoisted(() => vi.fn());
vi.mock("three-stdlib", () => ({
  GLTFLoader: class {
    load(...args: unknown[]) { return originalLoad(...args); }
  },
}));

afterEach(() => vi.restoreAllMocks());

describe("on-chain model resilience", () => {
  it("keeps the bare-import protection in a production bundle", async () => {
    const entry = fileURLToPath(new URL("./gltf-retention-check.ts", import.meta.url));
    const bundle = await rolldown({
      input: entry,
      external: ["three", "three-stdlib"],
      plugins: [{
        name: "resilience-test-entry",
        resolveId(id) { return id === entry ? entry : null; },
        load(id) {
          if (id === entry) return 'import "./gltf-resilience"; export const ready = true;';
          return null;
        },
      }],
    });
    try {
      const { output } = await bundle.generate({ format: "es" });
      const code = output.filter((item) => item.type === "chunk").map((item) => item.code).join("\n");
      expect(code).toContain("__bwGltfResilient");
      expect(code).toContain("Model unavailable, drawing nothing in its place:");
      expect(code).toContain("Texture unavailable, using blank:");
    } finally {
      await bundle.close();
    }
  });

  it("resolves failed model downloads to an empty scene instead of rejecting", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    originalLoad.mockImplementation((_url, _loaded, _progress, failed) => failed(new Error("Failed to fetch")));
    await import("./gltf-resilience");
    const { GLTFLoader } = await import("three-stdlib");
    const loaded = vi.fn();
    const failed = vi.fn();
    new GLTFLoader().load("https://ordinals.com/content/unavailable", loaded, undefined, failed);
    expect(loaded).toHaveBeenCalledOnce();
    expect(loaded.mock.calls[0]?.[0].scene.children).toHaveLength(0);
    expect(failed).not.toHaveBeenCalled();
  });

  it("leaves successful model downloads unchanged", async () => {
    const model = { scene: { children: ["original mesh"] } };
    originalLoad.mockImplementation((_url, loaded) => loaded(model));
    await import("./gltf-resilience");
    const { GLTFLoader } = await import("three-stdlib");
    const loaded = vi.fn();
    new GLTFLoader().load("https://ordinals.com/content/available", loaded);
    expect(loaded).toHaveBeenCalledWith(model);
  });
});