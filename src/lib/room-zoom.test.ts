import { describe, expect, it } from "vitest";
import { FULL_VIEW, ROOM_ZOOM_MAX, focusOn, panBy, wheelScale, zoomTo } from "./room-zoom";

describe("room zoom", () => {
  it("keeps the point under the cursor in place while zooming", () => {
    const u = 0.3, v = 0.6;
    const a = zoomTo(FULL_VIEW, 2, u, v);
    const b = zoomTo(a, 3.2, u, v);
    expect(b.x + u / b.s).toBeCloseTo(a.x + u / a.s, 6);
    expect(b.y + v / b.s).toBeCloseTo(a.y + v / a.s, 6);
    expect(a.x + u / a.s).toBeCloseTo(u, 6);
  });
  it("never leaves the room or passes the zoom limits", () => {
    expect(zoomTo(FULL_VIEW, 99).s).toBe(ROOM_ZOOM_MAX);
    expect(zoomTo(zoomTo(FULL_VIEW, 3, 0, 0), 0.1)).toEqual(FULL_VIEW);
    const edge = panBy(zoomTo(FULL_VIEW, 2), -5, 5);
    expect(edge).toEqual({ s: 2, x: 0.5, y: 0 });
    expect(focusOn(0.02, 0.98, 2)).toEqual({ s: 2, x: 0, y: 0.5 });
  });
  it("one trackpad flick of many small wheel events does not jump to the limit", () => {
    let s = 1;
    for (let i = 0; i < 30; i++) s = wheelScale(s, -4, 0);
    expect(s).toBeGreaterThan(1.1);
    expect(s).toBeLessThan(1.3);
  });
});
