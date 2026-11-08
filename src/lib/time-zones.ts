import { Temporal } from "temporal-polyfill";

/** True for any IANA zone (or alias) the runtime's time zone database knows. */
export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone || timeZone.length > 64) return false;
  try {
    Temporal.Now.zonedDateTimeISO(timeZone);
    return true;
  } catch {
    return false;
  }
}

let cachedZones: string[] | undefined;

/** Canonical IANA zones for pickers. `UTC` is added because some engines omit it. */
function listTimeZones(): string[] {
  cachedZones ??= [...new Set([...Intl.supportedValuesOf("timeZone"), "UTC"])].sort();
  return cachedZones;
}

/** UTC offset in minutes for `timeZone` at `epochMs`, e.g. -300 for New York in winter. */
export function offsetMinutesAt(timeZone: string, epochMs: number): number {
  const offsetNs = Temporal.Instant.fromEpochMilliseconds(epochMs).toZonedDateTimeISO(timeZone).offsetNanoseconds;
  return Math.round(offsetNs / 60_000_000_000);
}

/** "GMT+5:30"-style label for an offset in minutes. */
export function formatOffset(offsetMinutes: number): string {
  if (offsetMinutes === 0) return "GMT";
  const sign = offsetMinutes > 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  return `GMT${sign}${hours}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}`;
}

/** "America/Argentina/Buenos_Aires" → "Buenos Aires". */
export function timeZoneCity(timeZone: string): string {
  return (timeZone.split("/").pop() ?? timeZone).replaceAll("_", " ");
}

export type TimeZoneOption = { value: string; label: string; offset: number };

function toOption(value: string, atMs: number): TimeZoneOption {
  const offset = offsetMinutesAt(value, atMs);
  return { value, offset, label: `(${formatOffset(offset)}) ${value.replaceAll("_", " ")}` };
}

/**
 * Every zone labelled with its current offset, sorted west to east, for a native <select>.
 * `include` is added if missing: browsers may report a zone (e.g. "Asia/Kolkata") that the
 * runtime lists under another canonical name.
 */
export function timeZoneOptions(include?: string, atMs: number = Date.now()): TimeZoneOption[] {
  const zones = listTimeZones();
  const values = include && !zones.includes(include) && isValidTimeZone(include) ? [include, ...zones] : zones;
  return values.map((value) => toOption(value, atMs)).sort((a, b) => a.offset - b.offset || a.value.localeCompare(b.value));
}
