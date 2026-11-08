// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { layoutGrid } from "@/lib/grid-layout";
import { generateSlots } from "@/lib/slots";
import { PaintGrid } from "./paint-grid";

// Two days, 9:00–11:00 in 30-minute slots, viewed in the organizer's zone: a 2 × 4 grid.
const slots = generateSlots({
  timeZone: "Europe/Paris",
  startDate: "2030-06-03",
  endDate: "2030-06-04",
  dayStartMinutes: 9 * 60,
  dayEndMinutes: 11 * 60,
  slotMinutes: 30,
});
const layout = layoutGrid(slots, "Europe/Paris", 30);

beforeAll(() => {
  // jsdom has no layout engine.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.setPointerCapture ??= () => {};
  document.elementFromPoint ??= () => null;
});

afterEach(cleanup);

function Harness({ initial = [], onChange }: { initial?: number[]; onChange?: (slots: number[]) => void }) {
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set(initial));
  const [firstColumn, setFirstColumn] = useState(0);
  return (
    <PaintGrid
      layout={layout}
      slots={slots}
      timeZone="Europe/Paris"
      selected={selected}
      onChange={(next) => {
        setSelected(next);
        onChange?.([...next].sort((a, b) => a - b));
      }}
      firstColumn={firstColumn}
      onFirstColumnChange={setFirstColumn}
    />
  );
}

const cell = (col: number, row: number) =>
  document.querySelector<HTMLElement>(`[data-col="${col}"][data-row="${row}"]`)!;

const selectedSlots = () =>
  [...document.querySelectorAll<HTMLElement>('[role="gridcell"][aria-selected="true"]')].map((el) => Number(el.dataset.slot)).sort((a, b) => a - b);

/** Drags from one cell to another the way a browser does with pointer capture. */
function drag(from: HTMLElement, to: HTMLElement, { pointerType = "mouse", release = true } = {}) {
  const spy = vi.spyOn(document, "elementFromPoint").mockReturnValue(to);
  fireEvent.pointerDown(from, { pointerId: 1, pointerType, button: 0 });
  fireEvent.pointerMove(from, { pointerId: 1, pointerType });
  if (release) fireEvent.pointerUp(from, { pointerId: 1, pointerType });
  spy.mockRestore();
}

describe("PaintGrid", () => {
  it("paints the rectangle between the first and last cell of a drag", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    drag(cell(0, 1), cell(1, 2));
    // Day 1 rows 1–2 are slots 1, 2; day 2 rows 1–2 are slots 5, 6.
    expect(onChange).toHaveBeenLastCalledWith([1, 2, 5, 6]);
    expect(selectedSlots()).toEqual([1, 2, 5, 6]);
  });

  it("previews the stroke while dragging and only commits on release", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    drag(cell(0, 0), cell(0, 3), { release: false });
    expect(selectedSlots()).toEqual([0, 1, 2, 3]);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(cell(0, 0), { pointerId: 1 });
    expect(onChange).toHaveBeenCalledWith([0, 1, 2, 3]);
  });

  it("erases when the drag starts on a selected cell", () => {
    const onChange = vi.fn();
    render(<Harness initial={[0, 1, 2, 3, 4]} onChange={onChange} />);
    drag(cell(0, 1), cell(1, 0));
    expect(onChange).toHaveBeenLastCalledWith([2, 3]);
  });

  it("discards the stroke when the browser cancels the gesture", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    drag(cell(0, 0), cell(1, 3), { pointerType: "touch", release: false });
    expect(selectedSlots()).toHaveLength(8);
    fireEvent.pointerCancel(cell(0, 0), { pointerId: 1, pointerType: "touch" });
    expect(selectedSlots()).toEqual([]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("paints with touch the same way as with a mouse", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    drag(cell(1, 0), cell(1, 1), { pointerType: "touch" });
    expect(onChange).toHaveBeenLastCalledWith([4, 5]);
  });

  it("ignores right-clicks", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.pointerDown(cell(0, 0), { pointerId: 1, pointerType: "mouse", button: 2 });
    fireEvent.pointerUp(cell(0, 0), { pointerId: 1, pointerType: "mouse", button: 2 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("supports the keyboard: arrows move, Space toggles", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const grid = screen.getByRole("grid");
    act(() => cell(0, 0).focus());
    fireEvent.keyDown(grid, { key: "ArrowDown" });
    fireEvent.keyDown(grid, { key: "ArrowRight" });
    fireEvent.keyDown(grid, { key: " " });
    expect(onChange).toHaveBeenLastCalledWith([5]);
    expect(document.activeElement).toBe(cell(1, 1));
    fireEvent.keyDown(grid, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("labels every cell with its time and state for screen readers", () => {
    render(<Harness initial={[0]} />);
    expect(cell(0, 0).getAttribute("aria-label")).toMatch(/9:00.*available$/);
    expect(cell(0, 1).getAttribute("aria-label")).toMatch(/not available$/);
  });
});
