export type CalendarEvent = {
  /** Stable id, so re-downloading updates the same calendar entry instead of duplicating it. */
  uid: string;
  title: string;
  description?: string | null;
  url?: string;
  startMs: number;
  endMs: number;
  /** When the invite was generated; defaults to now. */
  stampMs?: number;
};

/** 20261110T150000Z — UTC, so calendar apps show it in each reader's own zone. */
export function formatIcsDate(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Escapes TEXT values per RFC 5545 §3.3.11. */
export function escapeIcsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Folds lines longer than 75 octets (RFC 5545 §3.1), never splitting a UTF-8 character. */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** A single-event iCalendar file that Apple, Google and Outlook calendars all import. */
export function buildIcs(event: CalendarEvent): string {
  const description = [event.description?.trim(), event.url].filter(Boolean).join("\n\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Overlap//Group Scheduling//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTAMP:${formatIcsDate(event.stampMs ?? Date.now())}`,
    `DTSTART:${formatIcsDate(event.startMs)}`,
    `DTEND:${formatIcsDate(event.endMs)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    ...(description ? [`DESCRIPTION:${escapeIcsText(description)}`] : []),
    ...(event.url ? [`URL:${event.url}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}

/** "Q3 Planning: Offsite!" → "q3-planning-offsite.ics" */
export function icsFilename(title: string): string {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "event"}.ics`;
}

/** Prefilled "add to Google Calendar" link for the same event. */
export function googleCalendarUrl(event: Omit<CalendarEvent, "uid" | "stampMs">): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${formatIcsDate(event.startMs)}/${formatIcsDate(event.endMs)}`,
    details: [event.description?.trim(), event.url].filter(Boolean).join("\n\n"),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
