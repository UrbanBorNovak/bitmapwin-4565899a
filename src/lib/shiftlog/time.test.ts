import { describe, expect, it } from "vitest";
import { addDays, fmtDate, fmtDateTime, ljDate, ljTime, ljToUtc, shiftCovers, shiftHours, weekDays, weekStart } from "./time";

describe("shiftlog time", () => {
  it("weeks run Monday through Sunday", () => {
    expect(weekStart("2026-12-25")).toBe("2026-12-21"); // Friday → Monday
    expect(weekStart("2026-12-27")).toBe("2026-12-21"); // Sunday stays in the same week
    expect(weekStart("2026-12-28")).toBe("2026-12-28");
    expect(weekDays("2026-12-28")[6]).toBe("2027-01-03");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("shows dates as DD.MM.YYYY and 24-hour Ljubljana time", () => {
    expect(fmtDate("2026-12-05")).toBe("05.12.2026");
    expect(fmtDateTime("2026-12-25T22:30:00Z")).toBe("25.12.2026 23:30");
    expect(fmtDateTime("2026-07-01T22:30:00Z")).toBe("02.07.2026 00:30");
    expect(ljDate(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
    expect(ljTime(new Date("2026-12-31T23:30:00Z"))).toBe("00:30");
  });

  it("turns a Ljubljana wall-clock time into the right UTC instant", () => {
    expect(ljToUtc("2026-12-25", "14:05").toISOString()).toBe("2026-12-25T13:05:00.000Z");
    expect(ljToUtc("2026-07-10", "14:05").toISOString()).toBe("2026-07-10T12:05:00.000Z");
  });

  it("counts working hours, including shifts past midnight", () => {
    expect(shiftHours("08:00:00", "16:00:00")).toBe(8);
    expect(shiftHours("15:30", "23:00")).toBe(7.5);
    expect(shiftHours("18:00", "02:00")).toBe(8);
    expect(shiftHours(null, null)).toBe(0);
  });

  it("knows who is scheduled at a given time", () => {
    expect(shiftCovers("08:00", "16:00", "08:00")).toBe(true);
    expect(shiftCovers("08:00", "16:00", "15:59")).toBe(true);
    expect(shiftCovers("08:00", "16:00", "16:00")).toBe(false);
    expect(shiftCovers("08:00", "16:00", "07:59")).toBe(false);
    expect(shiftCovers("18:00", "02:00", "23:30")).toBe(true);
    expect(shiftCovers("18:00", "02:00", "17:00")).toBe(false);
    expect(shiftCovers(null, null, "12:00")).toBe(false);
  });
});
