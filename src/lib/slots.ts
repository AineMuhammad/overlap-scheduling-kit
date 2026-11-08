import { Temporal } from "temporal-polyfill";

/** Everything that defines an event's grid of candidate time slots. */
export type GridSpec = {
  /** IANA zone the organizer defined the dates and daily window in. */
  timeZone: string;
  /** Inclusive ISO dates, e.g. "2026-03-06". */
  startDate: string;
  endDate: string;
  /** Daily window in minutes after local midnight; `dayEndMinutes` may be 1440 (end of day). */
  dayStartMinutes: number;
  dayEndMinutes: number;
  slotMinutes: number;
};

export const MINUTE_MS = 60_000;

/**
 * Wall-clock `minutes` on `date` in `timeZone` as a ZonedDateTime.
 * Local times skipped by a DST gap resolve forward ("compatible"), and 0/1440 use the
 * zone's real start of day, which isn't always 00:00.
 */
function zonedAt(date: Temporal.PlainDate, minutes: number, timeZone: string): Temporal.ZonedDateTime {
  if (minutes === 0) return date.toZonedDateTime({ timeZone });
  if (minutes >= 1440) return date.add({ days: 1 }).toZonedDateTime({ timeZone });
  const plainTime = new Temporal.PlainTime(Math.floor(minutes / 60), minutes % 60);
  return date.toZonedDateTime({ timeZone, plainTime });
}

/**
 * Start instants (epoch ms, ascending) of every slot in the grid.
 *
 * Slots step through *real* time from each day's window start, so a slot is always
 * `slotMinutes` long. On a spring-forward day the window holds fewer slots; on a
 * fall-back day the repeated hour yields extra ones. Partial slots at the end are dropped.
 */
export function generateSlots(spec: GridSpec): number[] {
  const slotMs = spec.slotMinutes * MINUTE_MS;
  const last = Temporal.PlainDate.from(spec.endDate);
  const slots: number[] = [];

  for (
    let date = Temporal.PlainDate.from(spec.startDate);
    Temporal.PlainDate.compare(date, last) <= 0;
    date = date.add({ days: 1 })
  ) {
    const start = zonedAt(date, spec.dayStartMinutes, spec.timeZone).epochMilliseconds;
    const end = zonedAt(date, spec.dayEndMinutes, spec.timeZone).epochMilliseconds;
    for (let t = start; t + slotMs <= end; t += slotMs) slots.push(t);
  }
  return slots;
}

/** Number of days in an inclusive ISO date range. */
export function daysInRange(startDate: string, endDate: string): number {
  return Temporal.PlainDate.from(startDate).until(Temporal.PlainDate.from(endDate), { largestUnit: "days" }).days + 1;
}

/** True when slots `start .. start+length-1` exist and follow each other without a gap. */
export function isContiguous(slots: readonly number[], start: number, length: number, slotMinutes: number): boolean {
  if (start < 0 || length < 1 || start + length > slots.length) return false;
  const slotMs = slotMinutes * MINUTE_MS;
  for (let i = start + 1; i < start + length; i++) {
    if (slots[i] - slots[i - 1] !== slotMs) return false;
  }
  return true;
}
