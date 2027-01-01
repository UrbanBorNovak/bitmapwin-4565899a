import { describe, expect, it } from "vitest";
import { buildRings, ringGates, ringNeighbours } from "./webrings";

describe("webrings", () => {
  it("groups by kind and era, sorted by height", () => {
    const rings = buildRings([
      { height: 742309, kind: "myspace", title: null },
      { height: 715093, kind: "myspace", title: null },
      { height: 5, kind: "info", title: null },
    ]);
    expect(rings.find((r) => r.slug === "kind-myspace")!.members).toEqual([715093, 742309]);
    expect(rings.find((r) => r.slug === "era-0")!.members).toEqual([5]);
    expect(rings.find((r) => r.slug === "era-3")!.members).toEqual([715093, 742309]);
  });
  it("wraps around at the ends", () => {
    expect(ringNeighbours([1, 2, 3], 3)).toEqual({ prev: 2, next: 1 });
    expect(ringNeighbours([1, 2, 3], 1)).toEqual({ prev: 3, next: 2 });
    expect(ringNeighbours([1, 2, 3], 9)).toBeNull();
  });
});

describe("webring gates", () => {
  const rings = buildRings([
    { height: 10, kind: "shop", title: null },
    { height: 20, kind: "shop", title: null },
    { height: 30, kind: "shop", title: null },
    { height: 300000, kind: "info", title: null },
  ]);
  it("offers a gate to the ring neighbours", () => {
    const g = ringGates(rings, 20).find((x) => x.slug === "kind-shop")!;
    expect([g.prev, g.next, g.size]).toEqual([10, 30, 3]);
    expect(g.others).toEqual([10, 30]);
  });
  it("offers no gate from a ring of one or a BITMAP with no page", () => {
    expect(ringGates(rings, 300000)).toEqual([]);
    expect(ringGates(rings, 999)).toEqual([]);
  });
});
