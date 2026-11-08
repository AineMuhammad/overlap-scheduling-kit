import { limits } from "@/config";

/** Start/end options for the daily window, every 30 minutes, 00:00 to 24:00. */
export const dayTimeOptions = Array.from({ length: 49 }, (_, i) => i * 30);

/** Meeting lengths that are whole slots and fit the daily window. */
export function durationOptions(slotMinutes: number, windowMinutes: number): number[] {
  const max = Math.min(windowMinutes, limits.maxDurationMinutes);
  const options: number[] = [];
  for (let minutes = slotMinutes; minutes <= max; minutes += slotMinutes) {
    // Past two hours, offer half-hour steps only, to keep the list short.
    if (minutes > 120 && minutes % 30 !== 0) continue;
    options.push(minutes);
  }
  return options;
}
