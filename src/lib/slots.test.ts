import { describe, expect, it } from "vitest";
import { daysInRange, generateSlots, isContiguous, type GridSpec } from "./slots";

const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16) + "Z";

const spec = (overrides: Partial<GridSpec>): GridSpec => ({
  timeZone: "America/New_York",
  startDate: "2030-03-04",
  endDate: "2030-03-04",
  dayStartMinutes: 9 * 60,
  dayEndMinutes: 12 * 60,
  slotMinutes: 30,
  ...overrides,
});

describe("generateSlots", () => {
  it("creates back-to-back slots for each day in the organizer's zone", () => {
    const slots = generateSlots(spec({ endDate: "2030-03-06" }));
    expect(slots).toHaveLength(18);
    expect(iso(slots[0])).toBe("2030-03-04T14:00Z"); // 9:00 EST
    expect(iso(slots[5])).toBe("2030-03-04T16:30Z");
    expect(iso(slots[6])).toBe("2030-03-05T14:00Z");
  });

  it("keeps local times fixed while the UTC offset changes at spring forward", () => {
    // US clocks spring forward on Sunday 2026-03-08.
    const slots = generateSlots(spec({ startDate: "2026-03-07", endDate: "2026-03-09", dayEndMinutes: 10 * 60 }));
    expect(slots.map(iso)).toEqual([
      "2026-03-07T14:00Z", "2026-03-07T14:30Z", // 9:00 EST
      "2026-03-08T13:00Z", "2026-03-08T13:30Z", // 9:00 EDT
      "2026-03-09T13:00Z", "2026-03-09T13:30Z",
    ]);
  });

  it("drops the hour that doesn't exist on a spring-forward day", () => {
    const slots = generateSlots(
      spec({ startDate: "2026-03-08", endDate: "2026-03-08", dayStartMinutes: 0, dayEndMinutes: 4 * 60, slotMinutes: 60 }),
    );
    // 00:00 EST, 01:00 EST, then 03:00 EDT — 02:00 never happens.
    expect(slots.map(iso)).toEqual(["2026-03-08T05:00Z", "2026-03-08T06:00Z", "2026-03-08T07:00Z"]);
  });

  it("includes both occurrences of the repeated hour on a fall-back day", () => {
    const slots = generateSlots(
      spec({ startDate: "2026-11-01", endDate: "2026-11-01", dayStartMinutes: 0, dayEndMinutes: 4 * 60, slotMinutes: 60 }),
    );
    // 00:00 EDT, 01:00 EDT, 01:00 EST, 02:00 EST, 03:00 EST: five real hours.
    expect(slots.map(iso)).toEqual([
      "2026-11-01T04:00Z", "2026-11-01T05:00Z", "2026-11-01T06:00Z", "2026-11-01T07:00Z", "2026-11-01T08:00Z",
    ]);
  });

  it("starts a window that opens inside a DST gap at the first real time", () => {
    const slots = generateSlots(
      spec({ startDate: "2026-03-08", endDate: "2026-03-08", dayStartMinutes: 150, dayEndMinutes: 240 }),
    );
    // 02:30 doesn't exist, so the window opens at 03:30 EDT and holds one slot.
    expect(slots.map(iso)).toEqual(["2026-03-08T07:30Z"]);
  });

  it("handles half-hour DST shifts (Lord Howe Island)", () => {
    // Clocks go back from 02:00 (+11) to 01:30 (+10:30) on 2026-04-05.
    const slots = generateSlots({
      timeZone: "Australia/Lord_Howe",
      startDate: "2026-04-05",
      endDate: "2026-04-05",
      dayStartMinutes: 60,
      dayEndMinutes: 180,
      slotMinutes: 30,
    });
    expect(slots).toHaveLength(5); // two hours of wall clock, two and a half real hours
  });

  it("supports a window ending at midnight", () => {
    const slots = generateSlots({
      timeZone: "Europe/London",
      startDate: "2030-01-01",
      endDate: "2030-01-01",
      dayStartMinutes: 22 * 60,
      dayEndMinutes: 1440,
      slotMinutes: 60,
    });
    expect(slots.map(iso)).toEqual(["2030-01-01T22:00Z", "2030-01-01T23:00Z"]);
  });

  it("drops a trailing partial slot", () => {
    expect(generateSlots(spec({ dayEndMinutes: 10 * 60 + 30, slotMinutes: 60 }))).toHaveLength(1);
  });
});

describe("daysInRange", () => {
  it("counts inclusive days, including across month ends and DST", () => {
    expect(daysInRange("2026-03-07", "2026-03-09")).toBe(3);
    expect(daysInRange("2026-01-31", "2026-02-01")).toBe(2);
    expect(daysInRange("2026-05-05", "2026-05-05")).toBe(1);
  });
});

describe("isContiguous", () => {
  const slots = generateSlots(spec({ endDate: "2030-03-05", dayEndMinutes: 10 * 60 })); // 2 days × 2 slots

  it("accepts back-to-back slots within a day", () => {
    expect(isContiguous(slots, 0, 2, 30)).toBe(true);
  });

  it("rejects windows that span the overnight gap or run off the end", () => {
    expect(isContiguous(slots, 1, 2, 30)).toBe(false);
    expect(isContiguous(slots, 3, 2, 30)).toBe(false);
    expect(isContiguous(slots, -1, 1, 30)).toBe(false);
  });
});
