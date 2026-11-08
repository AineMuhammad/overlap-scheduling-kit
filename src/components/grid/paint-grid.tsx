"use client";

import { useMemo, useState, type PointerEvent } from "react";
import { cn } from "@/lib/cn";
import { formatSlot } from "@/lib/format";
import type { GridLayout } from "@/lib/grid-layout";
import { applyStroke, slotsInRect, strokeModeFor, type CellPosition, type StrokeMode } from "@/lib/selection";
import { TimeGrid } from "./time-grid";

type Stroke = { pointerId: number; anchor: CellPosition; current: CellPosition; mode: StrokeMode };

type PaintGridProps = {
  layout: GridLayout;
  slots: readonly number[];
  timeZone: string;
  selected: ReadonlySet<number>;
  onChange: (next: Set<number>) => void;
  firstColumn: number;
  onFirstColumnChange: (column: number) => void;
};

function cellAt(element: Element | null): CellPosition | null {
  const cell = element?.closest<HTMLElement>("[data-cell]");
  if (!cell) return null;
  return { col: Number(cell.dataset.col), row: Number(cell.dataset.row) };
}

/**
 * Click-and-drag availability painting, for mouse, pen and touch alike (Pointer Events).
 * Dragging selects the rectangle between the first and current cell; starting on a selected
 * cell erases instead. Nothing is committed until the pointer is released, and a cancelled
 * gesture (e.g. the browser takes over the touch) discards the preview.
 */
export function PaintGrid({ layout, slots, timeZone, selected, onChange, firstColumn, onFirstColumnChange }: PaintGridProps) {
  const [stroke, setStroke] = useState<Stroke | null>(null);

  const shown = useMemo(
    () => (stroke ? applyStroke(selected, slotsInRect(layout, stroke.anchor, stroke.current), stroke.mode) : selected),
    [stroke, selected, layout],
  );

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target as Element;
    const position = cellAt(target);
    if (!position) return;
    event.preventDefault();
    // Capture so the stroke ends cleanly even if the pointer is released outside the grid.
    target.setPointerCapture?.(event.pointerId);
    const slot = layout.cells[position.col][position.row];
    setStroke({ pointerId: event.pointerId, anchor: position, current: position, mode: strokeModeFor(selected, slot) });
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!stroke || event.pointerId !== stroke.pointerId) return;
    // With capture, events target the first cell, so find the cell under the pointer.
    const position = cellAt(document.elementFromPoint(event.clientX, event.clientY));
    if (position && (position.col !== stroke.current.col || position.row !== stroke.current.row)) {
      setStroke({ ...stroke, current: position });
    }
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!stroke || event.pointerId !== stroke.pointerId) return;
    setStroke(null);
    onChange(applyStroke(selected, slotsInRect(layout, stroke.anchor, stroke.current), stroke.mode));
  }

  function onPointerCancel(event: PointerEvent<HTMLDivElement>) {
    if (stroke && event.pointerId === stroke.pointerId) setStroke(null);
  }

  function toggle(slot: number) {
    onChange(applyStroke(selected, [slot], strokeModeFor(selected, slot)));
  }

  return (
    <TimeGrid
      layout={layout}
      slots={slots}
      timeZone={timeZone}
      label="Your availability. Drag across times to mark them, or use arrow keys and Space."
      firstColumn={firstColumn}
      onFirstColumnChange={onFirstColumnChange}
      onActivate={toggle}
      bodyProps={{ onPointerDown, onPointerMove, onPointerUp, onPointerCancel }}
      cell={(slot) => {
        const on = shown.has(slot);
        return {
          selected: on,
          label: `${formatSlot(slots[slot], timeZone)}: ${on ? "available" : "not available"}`,
          className: cn(
            // touch-action: none lets a finger paint instead of scrolling the page.
            "cursor-pointer touch-none focus-visible:outline-foreground",
            on ? "bg-primary hover:bg-primary-hover" : "bg-surface hover:bg-primary-soft",
          ),
        };
      }}
    />
  );
}
