import { MINUTE_MS } from "./slots";

/** One participant's answer: indices into the event's slot list. */
export type Availability = { id: string; name: string; slots: readonly number[] };

/** How many participants can make each slot. */
export function countBySlot(slotCount: number, people: readonly Availability[]): number[] {
  const counts = new Array<number>(slotCount).fill(0);
  for (const person of people) {
    for (const slot of new Set(person.slots)) {
      if (slot >= 0 && slot < slotCount) counts[slot]++;
    }
  }
  return counts;
}

/** Splits participants into who can and can't make a slot, keeping their order. */
export function whoCanMake(slot: number, people: readonly Availability[]) {
  const available: Availability[] = [];
  const unavailable: Availability[] = [];
  for (const person of people) (person.slots.includes(slot) ? available : unavailable).push(person);
  return { available, unavailable };
}

/** Heatmap intensity 0–`levels`: 0 means nobody, `levels` means everyone. */
export function heatLevel(count: number, total: number, levels = 5): number {
  if (count <= 0 || total <= 0) return 0;
  return Math.min(levels, Math.ceil((count / total) * levels));
}

export type TimeWindow = {
  /** First slot index and slot count of the window. */
  start: number;
  length: number;
  startMs: number;
  endMs: number;
  /** Participants free for the whole window. */
  availableIds: string[];
};

export type BestWindowOptions = {
  /** Slot start instants (epoch ms, ascending). */
  slots: readonly number[];
  slotMinutes: number;
  durationMinutes: number;
  people: readonly Availability[];
  limit?: number;
};

/**
 * The best meeting windows of `durationMinutes`, most attendees first.
 *
 * A window must span back-to-back slots (never across the gap between two days' windows).
 * Ties go to the window with the most partial availability, then the earliest. Results
 * don't overlap each other, so the list offers genuinely different options.
 */
export function findBestWindows({ slots, slotMinutes, durationMinutes, people, limit = 5 }: BestWindowOptions): TimeWindow[] {
  const length = Math.max(1, Math.round(durationMinutes / slotMinutes));
  const slotMs = slotMinutes * MINUTE_MS;
  const n = slots.length;
  if (n < length || people.length === 0) return [];

  // Prefix sums make each window check O(1) per person.
  const breaks = prefixSums(n, (i) => i > 0 && slots[i] - slots[i - 1] !== slotMs);
  const personPrefixes = people.map((person) => {
    const set = new Set(person.slots);
    return prefixSums(n, (i) => set.has(i));
  });

  const candidates: { window: TimeWindow; partial: number }[] = [];
  for (let start = 0; start + length <= n; start++) {
    if (breaks[start + length] - breaks[start + 1] > 0) continue;
    const availableIds: string[] = [];
    let partial = 0;
    people.forEach((person, i) => {
      const free = personPrefixes[i][start + length] - personPrefixes[i][start];
      partial += free;
      if (free === length) availableIds.push(person.id);
    });
    if (availableIds.length === 0) continue;
    candidates.push({
      window: { start, length, startMs: slots[start], endMs: slots[start + length - 1] + slotMs, availableIds },
      partial,
    });
  }

  candidates.sort(
    (a, b) =>
      b.window.availableIds.length - a.window.availableIds.length ||
      b.partial - a.partial ||
      a.window.start - b.window.start,
  );

  const picked: TimeWindow[] = [];
  for (const { window } of candidates) {
    if (picked.length >= limit) break;
    const overlaps = picked.some((p) => window.start < p.start + p.length && p.start < window.start + window.length);
    if (!overlaps) picked.push(window);
  }
  return picked;
}

/** `result[i]` is how many of the first `i` indices satisfy `predicate`. */
function prefixSums(n: number, predicate: (i: number) => boolean): Int32Array {
  const sums = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + (predicate(i) ? 1 : 0);
  return sums;
}
