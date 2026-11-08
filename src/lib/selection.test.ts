import { describe, expect, it } from "vitest";
import { layoutGrid } from "./grid-layout";
import { applyStroke, moveCursor, slotsInRect, strokeModeFor } from "./selection";
import { generateSlots } from "./slots";

// New York 9–17 seen from Tokyo: the first column only has 23:00 and 23:30, so it has empty cells.
const slots = generateSlots({
  timeZone: "America/New_York",
  startDate: "2030-03-04",
  endDate: "2030-03-05",
  dayStartMinutes: 9 * 60,
  dayEndMinutes: 17 * 60,
  slotMinutes: 30,
});
const layout = layoutGrid(slots, "Asia/Tokyo", 30);

describe("slotsInRect", () => {
  it("collects the same slots whichever corner the drag started from", () => {
    const forward = slotsInRect(layout, { col: 1, row: 0 }, { col: 2, row: 1 });
    const backward = slotsInRect(layout, { col: 2, row: 1 }, { col: 1, row: 0 });
    expect(forward).toHaveLength(4);
    expect(new Set(backward)).toEqual(new Set(forward));
  });

  it("skips cells without a slot", () => {
    // Column 0 only has rows 14 and 15 (23:00, 23:30).
    const picked = slotsInRect(layout, { col: 0, row: 0 }, { col: 0, row: 15 });
    expect(picked).toEqual([0, 1]);
  });

  it("returns a single slot for a click", () => {
    const slot = layout.cells[1][3];
    expect(slotsInRect(layout, { col: 1, row: 3 }, { col: 1, row: 3 })).toEqual([slot]);
  });
});

describe("strokes", () => {
  it("paints when starting on an empty cell and erases when starting on a selected one", () => {
    const selected = new Set([2, 3]);
    expect(strokeModeFor(selected, 1)).toBe("add");
    expect(strokeModeFor(selected, 2)).toBe("remove");
  });

  it("applies a stroke without mutating the previous selection", () => {
    const selected = new Set([1, 2]);
    expect([...applyStroke(selected, [2, 3, 4], "add")].sort()).toEqual([1, 2, 3, 4]);
    expect([...applyStroke(selected, [2, 3], "remove")]).toEqual([1]);
    expect([...selected]).toEqual([1, 2]);
  });
});

describe("moveCursor", () => {
  it("moves with arrow keys and stays on the grid", () => {
    const lastRow = layout.rows.length - 1;
    const lastCol = layout.columns.length - 1;
    expect(moveCursor(layout, { col: 0, row: 0 }, "ArrowUp")).toEqual({ col: 0, row: 0 });
    expect(moveCursor(layout, { col: 0, row: 0 }, "ArrowDown")).toEqual({ col: 0, row: 1 });
    expect(moveCursor(layout, { col: lastCol, row: 2 }, "ArrowRight")).toEqual({ col: lastCol, row: 2 });
    expect(moveCursor(layout, { col: 1, row: 2 }, "ArrowLeft")).toEqual({ col: 0, row: 2 });
    expect(moveCursor(layout, { col: 1, row: 2 }, "End")).toEqual({ col: 1, row: lastRow });
    expect(moveCursor(layout, { col: 1, row: 2 }, "Home")).toEqual({ col: 1, row: 0 });
    expect(moveCursor(layout, { col: 1, row: 2 }, "x")).toEqual({ col: 1, row: 2 });
  });
});
