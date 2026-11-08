import { describe, expect, it } from "vitest";
import { layoutGrid } from "./grid-layout";
import { generateSlots, type GridSpec } from "./slots";

const hhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

function grid(spec: GridSpec, viewerZone: string) {
  const slots = generateSlots(spec);
  const layout = layoutGrid(slots, viewerZone, spec.slotMinutes);
  const rowLabels = layout.rows.map((row) => hhmm(row.minutes) + (row.fold ? "²" : ""));
  /** Wall times present in a column, top to bottom. */
  const columnTimes = (date: string) => {
    const col = layout.columns.indexOf(date);
    return layout.cells[col].flatMap((slot, row) => (slot >= 0 ? [rowLabels[row]] : []));
  };
  return { slots, layout, rowLabels, columnTimes };
}

const newYorkMorning: GridSpec = {
  timeZone: "America/New_York",
  startDate: "2030-03-04",
  endDate: "2030-03-06",
  dayStartMinutes: 9 * 60,
  dayEndMinutes: 12 * 60,
  slotMinutes: 30,
};

describe("layoutGrid", () => {
  it("matches the organizer's grid when viewed in the organizer's zone", () => {
    const { layout, rowLabels } = grid(newYorkMorning, "America/New_York");
    expect(layout.columns).toEqual(["2030-03-04", "2030-03-05", "2030-03-06"]);
    expect(rowLabels).toEqual(["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"]);
    expect(layout.rows.some((row) => row.gapBefore)).toBe(false);
    expect(layout.cells.flat().every((slot) => slot >= 0)).toBe(true);
  });

  it("splits a day across the viewer's midnight (New York 9–17 seen from Tokyo)", () => {
    const { layout, rowLabels, columnTimes } = grid(
      { ...newYorkMorning, dayEndMinutes: 17 * 60 },
      "Asia/Tokyo",
    );
    // 9:00 EST is 23:00 JST the same date; 17:00 EST is 07:00 JST the next date.
    expect(layout.columns).toEqual(["2030-03-04", "2030-03-05", "2030-03-06", "2030-03-07"]);
    expect(rowLabels[0]).toBe("00:00");
    expect(rowLabels.at(-1)).toBe("23:30");
    expect(columnTimes("2030-03-04")).toEqual(["23:00", "23:30"]);
    expect(columnTimes("2030-03-07")).toHaveLength(14); // 00:00–06:30

    const lateRow = rowLabels.indexOf("23:00");
    expect(layout.rows[lateRow].gapBefore).toBe(true);
    expect(layout.rows.filter((row) => row.gapBefore)).toHaveLength(1);
  });

  it("shifts rows when only the organizer's zone changes DST (US spring forward seen from London)", () => {
    const { layout, rowLabels, columnTimes } = grid(
      { ...newYorkMorning, startDate: "2026-03-06", endDate: "2026-03-10", dayEndMinutes: 10 * 60 },
      "Europe/London",
    );
    expect(layout.columns).toHaveLength(5);
    expect(rowLabels).toEqual(["13:00", "13:30", "14:00", "14:30"]);
    // Before 8 March New York is UTC−5 (14:00 in London); afterwards UTC−4 (13:00).
    expect(columnTimes("2026-03-06")).toEqual(["14:00", "14:30"]);
    expect(columnTimes("2026-03-07")).toEqual(["14:00", "14:30"]);
    expect(columnTimes("2026-03-08")).toEqual(["13:00", "13:30"]);
    expect(columnTimes("2026-03-10")).toEqual(["13:00", "13:30"]);
    expect(layout.rows.some((row) => row.gapBefore)).toBe(false);
  });

  it("handles the weeks when Europe and the US change clocks on different dates", () => {
    // Berlin falls back on 25 Oct 2026, New York on 1 Nov 2026.
    const { columnTimes } = grid(
      {
        timeZone: "Europe/Berlin",
        startDate: "2026-10-23",
        endDate: "2026-11-02",
        dayStartMinutes: 10 * 60,
        dayEndMinutes: 11 * 60,
        slotMinutes: 60,
      },
      "America/New_York",
    );
    expect(columnTimes("2026-10-23")).toEqual(["04:00"]); // CEST → EDT: 6 h apart
    expect(columnTimes("2026-10-26")).toEqual(["05:00"]); // CET → EDT: 5 h apart
    expect(columnTimes("2026-10-31")).toEqual(["05:00"]);
    expect(columnTimes("2026-11-02")).toEqual(["04:00"]); // CET → EST: 6 h apart again
  });

  it("gives the repeated hour on the viewer's fall-back day its own rows, in time order", () => {
    const { layout, rowLabels, columnTimes } = grid(
      {
        timeZone: "America/New_York",
        startDate: "2026-10-31",
        endDate: "2026-11-01",
        dayStartMinutes: 0,
        dayEndMinutes: 3 * 60,
        slotMinutes: 30,
      },
      "America/New_York",
    );
    expect(rowLabels).toEqual(["00:00", "00:30", "01:00", "01:30", "01:00²", "01:30²", "02:00", "02:30"]);
    expect(columnTimes("2026-11-01")).toEqual(rowLabels);
    // The day before has no repeated hour, so those cells stay empty.
    expect(columnTimes("2026-10-31")).toEqual(["00:00", "00:30", "01:00", "01:30", "02:00", "02:30"]);
    expect(layout.rows.some((row) => row.gapBefore)).toBe(false);
  });

  it("leaves the skipped hour empty on the viewer's spring-forward day", () => {
    const { rowLabels, columnTimes } = grid(
      {
        timeZone: "America/New_York",
        startDate: "2026-03-07",
        endDate: "2026-03-08",
        dayStartMinutes: 0,
        dayEndMinutes: 4 * 60,
        slotMinutes: 60,
      },
      "America/New_York",
    );
    expect(rowLabels).toEqual(["00:00", "01:00", "02:00", "03:00"]);
    expect(columnTimes("2026-03-08")).toEqual(["00:00", "01:00", "03:00"]);
  });

  it("supports zones with non-hour offsets", () => {
    const { rowLabels } = grid({ ...newYorkMorning, endDate: "2030-03-04" }, "Asia/Kathmandu");
    expect(rowLabels[0]).toBe("19:45"); // UTC+5:45
  });

  it("maps every slot to exactly one cell", () => {
    const { slots, layout } = grid({ ...newYorkMorning, dayEndMinutes: 17 * 60 }, "Asia/Tokyo");
    slots.forEach((_, slot) => {
      const { col, row } = layout.positions[slot];
      expect(layout.cells[col][row]).toBe(slot);
    });
    expect(layout.cells.flat().filter((slot) => slot >= 0)).toHaveLength(slots.length);
  });
});
