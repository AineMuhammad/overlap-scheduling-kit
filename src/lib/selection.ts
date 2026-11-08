import type { GridLayout } from "./grid-layout";

export type CellPosition = { col: number; row: number };
export type StrokeMode = "add" | "remove";

/** Slots inside the rectangle spanned by two cells (inclusive), skipping empty cells. */
export function slotsInRect(layout: GridLayout, a: CellPosition, b: CellPosition): number[] {
  const slots: number[] = [];
  for (let col = Math.min(a.col, b.col); col <= Math.max(a.col, b.col); col++) {
    for (let row = Math.min(a.row, b.row); row <= Math.max(a.row, b.row); row++) {
      const slot = layout.cells[col]?.[row] ?? -1;
      if (slot >= 0) slots.push(slot);
    }
  }
  return slots;
}

/** A stroke that starts on a selected cell erases; one that starts on an empty cell paints. */
export function strokeModeFor(selected: ReadonlySet<number>, startSlot: number): StrokeMode {
  return selected.has(startSlot) ? "remove" : "add";
}

export function applyStroke(selected: ReadonlySet<number>, slots: readonly number[], mode: StrokeMode): Set<number> {
  const next = new Set(selected);
  for (const slot of slots) {
    if (mode === "add") next.add(slot);
    else next.delete(slot);
  }
  return next;
}

/** Moves a keyboard cursor one step, staying on the grid. */
export function moveCursor(layout: GridLayout, from: CellPosition, key: string): CellPosition {
  const maxCol = layout.columns.length - 1;
  const maxRow = layout.rows.length - 1;
  switch (key) {
    case "ArrowUp":
      return { ...from, row: Math.max(0, from.row - 1) };
    case "ArrowDown":
      return { ...from, row: Math.min(maxRow, from.row + 1) };
    case "ArrowLeft":
      return { ...from, col: Math.max(0, from.col - 1) };
    case "ArrowRight":
      return { ...from, col: Math.min(maxCol, from.col + 1) };
    case "Home":
      return { ...from, row: 0 };
    case "End":
      return { ...from, row: maxRow };
    default:
      return from;
  }
}
