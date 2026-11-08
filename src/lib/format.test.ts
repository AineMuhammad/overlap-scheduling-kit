import { describe, expect, it } from "vitest";
import { formatDayHeader, formatDayWindow, formatDuration, formatRange, formatSlot, formatTime } from "./format";

const at = Date.UTC(2026, 10, 10, 15, 0); // Tue 10 Nov 2026, 15:00 UTC

describe("format", () => {
  it("formats times in the viewer's zone", () => {
    expect(formatTime(at, "America/New_York", "en-US")).toBe("10:00 AM");
    expect(formatTime(at, "Asia/Tokyo", "en-GB")).toBe("00:00");
  });

  it("formats day headers independently of the runtime zone", () => {
    expect(formatDayHeader("2026-11-10", "en-US")).toEqual({ weekday: "Tue", date: "Nov 10" });
  });

  it("includes the zone in full slot labels", () => {
    expect(formatSlot(at, "America/New_York", "en-US")).toBe("Tue, Nov 10, 10:00 AM EST");
  });

  it("formats ranges compactly", () => {
    expect(formatRange(at, at + 3_600_000, "Europe/London", "en-US")).toMatch(/Tue, Nov 10, 3:00\s?–\s?4:00\sPM/);
  });

  it("formats daily windows and durations", () => {
    expect(formatDayWindow(540, 1020, "en-US")).toBe("9:00 AM – 5:00 PM");
    expect(formatDuration(30)).toBe("30 min");
    expect(formatDuration(60)).toBe("1 hr");
    expect(formatDuration(90)).toBe("1 hr 30 min");
  });
});
