import { describe, expect, it } from "vitest";
import { buildIcs, escapeIcsText, foldIcsLine, formatIcsDate, googleCalendarUrl, icsFilename } from "./ics";

const start = Date.UTC(2026, 10, 10, 15, 0);
const end = Date.UTC(2026, 10, 10, 16, 30);

describe("formatIcsDate", () => {
  it("formats instants as UTC basic format", () => {
    expect(formatIcsDate(start)).toBe("20261110T150000Z");
  });
});

describe("escapeIcsText", () => {
  it("escapes backslashes, separators and newlines", () => {
    expect(escapeIcsText("a, b; c\\d\nnext\r\nline")).toBe("a\\, b\; c\\\\d\\nnext\\nline");
  });
});

describe("foldIcsLine", () => {
  const utf8 = (s: string) => new TextEncoder().encode(s).length;

  it("leaves short lines alone", () => {
    expect(foldIcsLine("SUMMARY:Hi")).toBe("SUMMARY:Hi");
  });

  it("folds at 75 octets with a leading space on continuation lines", () => {
    const folded = foldIcsLine("X".repeat(160));
    const lines = folded.split("\r\n");
    expect(lines.map(utf8)).toEqual([75, 75, 12]);
    expect(lines.slice(1).every((line) => line.startsWith(" "))).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe("X".repeat(160));
  });

  it("never splits a multi-byte character", () => {
    const value = "SUMMARY:" + "é🎉".repeat(30);
    const folded = foldIcsLine(value);
    expect(folded.split("\r\n").every((line) => utf8(line) <= 75)).toBe(true);
    expect(folded.replace(/\r\n /g, "")).toBe(value);
  });
});

describe("buildIcs", () => {
  const ics = buildIcs({
    uid: "abc@example.com",
    title: "Planning, part 2; kickoff",
    description: "Bring notes.\nAgenda inside.",
    url: "https://example.com/e/abc",
    startMs: start,
    endMs: end,
    stampMs: Date.UTC(2026, 10, 1),
  });

  it("produces a valid single-event calendar with CRLF line endings", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VEVENT\r\nEND:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/\n/);
  });

  it("uses UTC start and end times and escapes text", () => {
    expect(ics).toContain("DTSTART:20261110T150000Z\r\n");
    expect(ics).toContain("DTEND:20261110T163000Z\r\n");
    expect(ics).toContain("DTSTAMP:20261101T000000Z\r\n");
    expect(ics).toContain("UID:abc@example.com\r\n");
    expect(ics).toContain("SUMMARY:Planning\\, part 2\; kickoff\r\n");
    expect(ics).toContain("DESCRIPTION:Bring notes.\\nAgenda inside.\\n\\nhttps://example.com/e/abc");
  });

  it("omits DESCRIPTION when there is nothing to say", () => {
    const bare = buildIcs({ uid: "x", title: "T", startMs: start, endMs: end, stampMs: start });
    expect(bare).not.toContain("DESCRIPTION");
    expect(bare).not.toContain("URL:");
  });
});

describe("icsFilename", () => {
  it("slugifies titles, dropping accents and symbols", () => {
    expect(icsFilename("Q3 Planning: Café Offsite!")).toBe("q3-planning-cafe-offsite.ics");
    expect(icsFilename("🎉🎉")).toBe("event.ics");
  });
});

describe("googleCalendarUrl", () => {
  it("prefills title and UTC dates", () => {
    const url = new URL(googleCalendarUrl({ title: "Sync", startMs: start, endMs: end }));
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("text")).toBe("Sync");
    expect(url.searchParams.get("dates")).toBe("20261110T150000Z/20261110T163000Z");
  });
});
