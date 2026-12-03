import { afterEach, describe, expect, it, vi } from "vitest";
import { nearbyHeights, scheduleNearby } from "./oasis-load-schedule";
afterEach(() => vi.useRealTimers());
describe("Oasis neighborhood loading", () => {
  it("prioritizes the current BITMAP and clips grid edges", () => {
    expect(nearbyHeights(367613, 1)[0]).toBe(367613);
    expect(nearbyHeights(0, 1)).toEqual([0, 1, 1000, 1001]);
    expect(nearbyHeights(999999, 1)).toEqual([999999, 998999, 999998, 998998]);
    expect(nearbyHeights(-1, 1)).toEqual([]);
  });
  it("admits one detail per beat and cancels abandoned work", () => {
    vi.useFakeTimers();
    const show = vi.fn(), warm = vi.fn(async () => {});
    const cancel = scheduleNearby(367613, show, warm);
    expect(show.mock.calls).toEqual([[367613]]);
    vi.advanceTimersByTime(80);
    expect(show).toHaveBeenCalledTimes(2);
    expect(warm).not.toHaveBeenCalled();
    cancel();
    vi.advanceTimersByTime(5000);
    expect(show).toHaveBeenCalledTimes(2);
    expect(warm).not.toHaveBeenCalled();
  });
  it("waits for each prefetch before starting another and stops after cancellation", async () => {
    vi.useFakeTimers();
    let resolve: (() => void) | undefined;
    const warm = vi.fn(() => new Promise<void>(done => { resolve = done; }));
    const show = vi.fn();
    const cancel = scheduleNearby(367613, show, warm);
    await vi.advanceTimersByTimeAsync(2000);
    expect(show).toHaveBeenCalledTimes(9);
    expect(warm).toHaveBeenCalledTimes(1);
    cancel();
    resolve?.();
    await vi.advanceTimersByTimeAsync(5000);
    expect(warm).toHaveBeenCalledTimes(1);
  });
});