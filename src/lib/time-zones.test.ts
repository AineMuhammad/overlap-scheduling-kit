import { describe, expect, it } from "vitest";
import { formatOffset, isValidTimeZone, offsetMinutesAt, timeZoneCity, timeZoneOptions } from "./time-zones";

describe("time zones", () => {
  it("validates IANA names", () => {
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });

  it("reads offsets that change with DST", () => {
    expect(offsetMinutesAt("America/New_York", Date.UTC(2026, 0, 15))).toBe(-300);
    expect(offsetMinutesAt("America/New_York", Date.UTC(2026, 6, 15))).toBe(-240);
    expect(offsetMinutesAt("Asia/Kolkata", Date.UTC(2026, 6, 15))).toBe(330);
  });

  it("formats offsets compactly", () => {
    expect(formatOffset(0)).toBe("GMT");
    expect(formatOffset(-300)).toBe("GMT-5");
    expect(formatOffset(330)).toBe("GMT+5:30");
    expect(formatOffset(345)).toBe("GMT+5:45");
  });

  it("derives a readable city", () => {
    expect(timeZoneCity("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
  });

  it("lists every zone west to east, including UTC", () => {
    const options = timeZoneOptions(undefined, Date.UTC(2026, 0, 15));
    expect(options.some((o) => o.value === "UTC")).toBe(true);
    expect(options.map((o) => o.offset)).toEqual([...options.map((o) => o.offset)].sort((a, b) => a - b));
    expect(options.find((o) => o.value === "America/Los_Angeles")?.label).toBe("(GMT-8) America/Los Angeles");
  });

  it("adds a valid zone the runtime lists under another name", () => {
    const zones = timeZoneOptions("Asia/Kolkata").map((o) => o.value);
    expect(zones).toContain("Asia/Kolkata");
    expect(timeZoneOptions("Not/AZone").map((o) => o.value)).not.toContain("Not/AZone");
  });
});
