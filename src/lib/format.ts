import { Temporal } from "temporal-polyfill";
import { formatOffset, offsetMinutesAt } from "./time-zones";

type Locale = string | undefined;

const formatterCache = new Map<string, Intl.DateTimeFormat>();

// ICU versions differ on thin/narrow no-break spaces ("9:00\u202fAM", "10\u2009–\u200914"); normalizing
// keeps server-rendered and hydrated text identical across Node and browsers.
const unusualSpaces = /[\u2009\u202f\u00a0]/g;
const clean = (text: string) => text.replace(unusualSpaces, " ");

function formatter(locale: Locale, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale ?? ""}|${JSON.stringify(options)}`;
  let cached = formatterCache.get(key);
  if (!cached) {
    cached = new Intl.DateTimeFormat(locale, options);
    formatterCache.set(key, cached);
  }
  return cached;
}

/** 24-hour locales read "09:00", not "9:00", in calendar grids. */
function hourStyle(locale: Locale): "numeric" | "2-digit" {
  const { hourCycle } = formatter(locale, { hour: "numeric" }).resolvedOptions();
  return hourCycle === "h23" || hourCycle === "h24" ? "2-digit" : "numeric";
}

/** "9:00 AM" / "09:00", depending on locale. */
export function formatTime(ms: number, timeZone: string, locale?: Locale): string {
  return clean(formatter(locale, { timeZone, hour: hourStyle(locale), minute: "2-digit" }).format(ms));
}

/** Column header parts for a plain ISO date: { weekday: "Tue", date: "Nov 10" }. */
export function formatDayHeader(isoDate: string, locale?: Locale) {
  const { year, month, day } = Temporal.PlainDate.from(isoDate);
  // Noon UTC renders the same calendar date in every locale.
  const ms = Date.UTC(year, month - 1, day, 12);
  return {
    weekday: clean(formatter(locale, { timeZone: "UTC", weekday: "short" }).format(ms)),
    date: clean(formatter(locale, { timeZone: "UTC", month: "short", day: "numeric" }).format(ms)),
  };
}

/** "Tue, Nov 10, 9:00 AM EST" — used for tooltips and screen readers. */
export function formatSlot(ms: number, timeZone: string, locale?: Locale): string {
  return clean(formatter(locale, {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(ms));
}

/** "Tue, Nov 10 · 3:00 – 4:00 PM" (or both dates when the range crosses midnight). */
export function formatRange(startMs: number, endMs: number, timeZone: string, locale?: Locale): string {
  return clean(formatter(locale, {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).formatRange(startMs, endMs));
}

/** "Thursday, November 12, 2026" for prominent dates. */
export function formatLongDate(ms: number, timeZone: string, locale?: Locale): string {
  return clean(formatter(locale, { timeZone, weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(ms));
}

/** "Nov 9 – 13, 2026" for an inclusive ISO date range. */
export function formatDateRange(startDate: string, endDate: string, locale?: Locale): string {
  const toMs = (iso: string) => {
    const { year, month, day } = Temporal.PlainDate.from(iso);
    return Date.UTC(year, month - 1, day, 12);
  };
  return clean(formatter(locale, { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }).formatRange(
    toMs(startDate),
    toMs(endDate),
  ));
}

/** "9:00 AM" for a wall-clock time given in minutes after midnight. */
export function formatClock(minutes: number, locale?: Locale): string {
  return formatTime(Date.UTC(2000, 0, 1, 0, minutes), "UTC", locale);
}

/** "9:00 AM – 5:00 PM" for a daily window given in minutes, as wall-clock times. */
export function formatDayWindow(startMinutes: number, endMinutes: number, locale?: Locale): string {
  return `${formatClock(startMinutes, locale)} – ${formatClock(endMinutes, locale)}`;
}

/** "GMT-5" at a given moment (offsets change with DST). */
export function formatZoneOffset(timeZone: string, atMs: number = Date.now()): string {
  return formatOffset(offsetMinutesAt(timeZone, atMs));
}

/** "30 min", "1 hr", "1 hr 30 min". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
}
