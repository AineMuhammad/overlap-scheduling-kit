import { describe, expect, it } from "vitest";
import { countBySlot, findBestWindows, heatLevel, whoCanMake, type Availability } from "./overlap";
import { generateSlots } from "./slots";

const person = (id: string, slots: number[]): Availability => ({ id, name: id.toUpperCase(), slots });

// Two days with four 30-minute slots each: indices 0–3 and 4–7, with an overnight gap between 3 and 4.
const twoDays = generateSlots({
  timeZone: "Europe/London",
  startDate: "2030-06-03",
  endDate: "2030-06-04",
  dayStartMinutes: 9 * 60,
  dayEndMinutes: 11 * 60,
  slotMinutes: 30,
});

describe("countBySlot", () => {
  it("counts each participant once per slot and ignores out-of-range indices", () => {
    const counts = countBySlot(4, [person("a", [0, 1, 1]), person("b", [1, 3, 9]), person("c", [])]);
    expect(counts).toEqual([1, 2, 0, 1]);
  });
});

describe("whoCanMake", () => {
  it("splits participants into available and unavailable", () => {
    const { available, unavailable } = whoCanMake(1, [person("a", [1]), person("b", [2]), person("c", [1, 2])]);
    expect(available.map((p) => p.id)).toEqual(["a", "c"]);
    expect(unavailable.map((p) => p.id)).toEqual(["b"]);
  });
});

describe("heatLevel", () => {
  it("scales counts to discrete levels relative to the group size", () => {
    expect(heatLevel(0, 5)).toBe(0);
    expect(heatLevel(1, 5)).toBe(1);
    expect(heatLevel(3, 4)).toBe(4);
    expect(heatLevel(5, 5)).toBe(5);
    expect(heatLevel(2, 0)).toBe(0);
  });
});

describe("findBestWindows", () => {
  it("returns nothing without participants", () => {
    expect(findBestWindows({ slots: twoDays, slotMinutes: 30, durationMinutes: 60, people: [] })).toEqual([]);
  });

  it("ranks windows where everyone is free first", () => {
    const people = [person("a", [0, 1, 2]), person("b", [1, 2]), person("c", [1, 2, 3])];
    const [best] = findBestWindows({ slots: twoDays, slotMinutes: 30, durationMinutes: 60, people });
    expect(best.start).toBe(1);
    expect(best.length).toBe(2);
    expect(best.availableIds).toEqual(["a", "b", "c"]);
    expect(best.startMs).toBe(twoDays[1]);
    expect(best.endMs).toBe(twoDays[2] + 30 * 60_000);
  });

  it("never proposes a window across the gap between two days", () => {
    // Everyone has 11:30 on day 1 and 09:00 on day 2, which are not back to back.
    const people = [person("a", [3, 4]), person("b", [3, 4])];
    expect(findBestWindows({ slots: twoDays, slotMinutes: 30, durationMinutes: 60, people })).toEqual([]);
  });

  it("breaks ties by partial availability, then by the earliest start", () => {
    const people = [person("a", [2, 3, 4]), person("b", [3, 4]), person("c", [0, 1])];
    const windows = findBestWindows({ slots: twoDays, slotMinutes: 30, durationMinutes: 60, people });
    // [2,3] has A fully plus B half-free; [0,1] has only C.
    expect(windows.map((w) => [w.start, w.availableIds])).toEqual([
      [2, ["a"]],
      [0, ["c"]],
    ]);
  });

  it("returns non-overlapping options up to the limit", () => {
    const everyone = [0, 1, 2, 3];
    const people = [person("a", everyone), person("b", everyone)];
    const windows = findBestWindows({ slots: twoDays, slotMinutes: 30, durationMinutes: 60, people, limit: 5 });
    expect(windows.map((w) => w.start)).toEqual([0, 2]);
    expect(
      findBestWindows({ slots: twoDays, slotMinutes: 30, durationMinutes: 60, people, limit: 1 }).map((w) => w.start),
    ).toEqual([0]);
  });

  it("treats a one-slot meeting as single cells", () => {
    const windows = findBestWindows({
      slots: twoDays,
      slotMinutes: 30,
      durationMinutes: 30,
      people: [person("a", [5]), person("b", [5, 6])],
    });
    expect(windows.map((w) => [w.start, w.availableIds.length])).toEqual([
      [5, 2],
      [6, 1],
    ]);
  });
});
