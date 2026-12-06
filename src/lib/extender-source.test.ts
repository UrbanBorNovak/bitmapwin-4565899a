import { describe, expect, it } from "vitest";
import { extenderJavaScript } from "./extender-source";

describe("extender JavaScript preparation", () => {
  it("removes the Alpine Goat Peaks typed object arrays", () => {
    const code = extenderJavaScript("const mistPuffs: { handle: Handle; speed: number }[] = []; mistPuffs.push({ handle: 'p1', speed: 0.3 }); return mistPuffs[0].speed;");
    expect(new Function(code)()).toBe(0.3);
  });

  it("removes the Neon Night Market Handle array annotation", () => {
    const code = extenderJavaScript("const lanternHandles: Handle[] = []; lanternHandles.push('p1'); return lanternHandles[0];");
    expect(new Function(code)()).toBe("p1");
  });

  it("removes Silverwood number assertions without changing arithmetic", () => {
    const code = extenderJavaScript("const stokes = (state.get('fire_stoked', 0) as number) + 1; return stokes;");
    expect(new Function("state", code)({ get: () => 4 })).toBe(5);
  });

  it("leaves valid source, strings, object fields and ternaries unchanged", () => {
    const source = '// as number : Handle[]\nconst x = { label: "as number", color: "#173038" };\nconst text = true ? `Price: ${2}` : "const mistPuffs: Handle[]";';
    expect(extenderJavaScript(source)).toBe(source);
  });

  it("never executes untrusted code while preparing it", () => {
    expect(extenderJavaScript("throw new Error('must not execute');")).toBe("throw new Error('must not execute');");
  });

  it("rejects incomplete source instead of inventing missing code", () => {
    expect(() => extenderJavaScript("const missing = {" )).toThrow();
  });
});