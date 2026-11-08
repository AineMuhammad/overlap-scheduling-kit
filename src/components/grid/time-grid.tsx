"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Temporal } from "temporal-polyfill";
import { useElementWidth } from "@/hooks/use-element-width";
import { cn } from "@/lib/cn";
import { formatDayHeader, formatTime } from "@/lib/format";
import type { GridLayout } from "@/lib/grid-layout";
import { moveCursor, type CellPosition } from "@/lib/selection";
import { ChevronLeftIcon, ChevronRightIcon } from "../icons";

const GUTTER = 64;
const MIN_COLUMN = 50;

export type CellAppearance = { className: string; content?: ReactNode; label: string; selected?: boolean };

type TimeGridProps = {
  layout: GridLayout;
  slots: readonly number[];
  timeZone: string;
  /** Accessible name of the grid. */
  label: string;
  firstColumn: number;
  onFirstColumnChange: (column: number) => void;
  cell: (slot: number) => CellAppearance;
  /** Space / Enter on a focused cell. */
  onActivate?: (slot: number) => void;
  /** The keyboard cursor moved to a cell (slot is -1 for an empty cell). */
  onCursorChange?: (slot: number) => void;
  /** Extra props for the element holding the cells, e.g. pointer handlers. */
  bodyProps?: HTMLAttributes<HTMLDivElement>;
  className?: string;
};

/**
 * Calendar-style frame shared by the paint grid and the heatmap: day columns, time rows,
 * paging when the days don't fit, and arrow-key navigation with a roving tab stop.
 */
export function TimeGrid({
  layout,
  slots,
  timeZone,
  label,
  firstColumn,
  onFirstColumnChange,
  cell,
  onActivate,
  onCursorChange,
  bodyProps,
  className,
}: TimeGridProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const width = useElementWidth(containerRef, 720);
  const total = layout.columns.length;
  const visible = Math.max(1, Math.min(total, Math.floor((width - GUTTER) / MIN_COLUMN)));
  const start = Math.max(0, Math.min(firstColumn, total - visible));
  const columns = layout.columns.slice(start, start + visible);

  const [cursorState, setCursor] = useState<CellPosition>({ col: 0, row: 0 });
  const cursor = { col: Math.min(Math.max(cursorState.col, start), start + visible - 1), row: Math.min(cursorState.row, layout.rows.length - 1) };
  const focusPending = useRef(false);

  useEffect(() => {
    if (!focusPending.current) return;
    focusPending.current = false;
    containerRef.current?.querySelector<HTMLElement>(`[data-col="${cursor.col}"][data-row="${cursor.row}"]`)?.focus();
  });

  const rowLabels = useMemo(
    () =>
      layout.rows.map((_, row) => {
        const sample = layout.cells.find((column) => column[row] >= 0)?.[row] ?? -1;
        return sample >= 0 ? formatTime(slots[sample], timeZone) : "";
      }),
    [layout, slots, timeZone],
  );

  const today = useMemo(() => Temporal.Now.plainDateISO(timeZone).toString(), [timeZone]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === " " || event.key === "Enter") {
      const slot = layout.cells[cursor.col]?.[cursor.row] ?? -1;
      if (slot >= 0 && onActivate) {
        event.preventDefault();
        onActivate(slot);
      }
      return;
    }
    const next = moveCursor(layout, cursor, event.key);
    if (next === cursor || (next.col === cursor.col && next.row === cursor.row)) return;
    event.preventDefault();
    if (next.col < start) onFirstColumnChange(next.col);
    else if (next.col >= start + visible) onFirstColumnChange(next.col - visible + 1);
    focusPending.current = true;
    setCursor(next);
    onCursorChange?.(layout.cells[next.col]?.[next.row] ?? -1);
  }

  const first = columns[0] ? formatDayHeader(columns[0]) : null;
  const last = columns.at(-1) ? formatDayHeader(columns.at(-1)!) : null;

  return (
    <div ref={containerRef} className={cn("flex min-w-0 flex-col gap-2", className)}>
      {total > visible && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted" aria-live="polite">
            {first && last && `${first.weekday} ${first.date} – ${last.weekday} ${last.date}`}
            <span className="sr-only">
              , days {start + 1} to {start + columns.length} of {total}
            </span>
          </p>
          <div className="flex gap-1">
            <PagerButton label="Earlier days" disabled={start === 0} onClick={() => onFirstColumnChange(Math.max(0, start - visible))}>
              <ChevronLeftIcon />
            </PagerButton>
            <PagerButton
              label="Later days"
              disabled={start + visible >= total}
              onClick={() => onFirstColumnChange(Math.min(total - visible, start + visible))}
            >
              <ChevronRightIcon />
            </PagerButton>
          </div>
        </div>
      )}

      <div
        role="grid"
        aria-label={label}
        aria-rowcount={layout.rows.length + 1}
        aria-colcount={columns.length + 1}
        onKeyDown={handleKeyDown}
        className="grid select-none"
        style={{ gridTemplateColumns: `${GUTTER}px repeat(${columns.length}, minmax(0, 1fr))` }}
      >
        <div role="row" className="contents">
          <div role="columnheader" className="sticky top-16 z-10 bg-surface" aria-label="Time" />
          {columns.map((date) => {
            const header = formatDayHeader(date);
            const isToday = date === today;
            return (
              <div
                key={date}
                role="columnheader"
                aria-label={`${header.weekday} ${header.date}`}
                className="sticky top-16 z-10 flex flex-col items-center bg-surface px-0.5 pb-2 text-center"
              >
                <span className={cn("text-[11px] font-medium tracking-wide uppercase", isToday ? "text-primary" : "text-muted")}>
                  {header.weekday}
                </span>
                <span className={cn("text-[13px] font-semibold whitespace-nowrap tabular-nums sm:text-sm", isToday && "text-primary")}>
                  {header.date}
                </span>
              </div>
            );
          })}
        </div>

        <div {...bodyProps} className={cn("contents", bodyProps?.className)}>
          {layout.rows.map((row, r) => {
            const onHour = row.minutes % 60 === 0;
            const showLabel = onHour || r === 0 || row.gapBefore || row.fold > 0 || layout.rows[r - 1]?.fold > 0;
            return (
              <Fragment key={row.key}>
                {row.gapBefore && (
                  <div role="presentation" className="col-span-full flex h-4 items-center gap-2 pl-2" aria-hidden>
                    <span className="h-px flex-1 border-t border-dashed border-border-strong" />
                  </div>
                )}
                <div role="row" className="contents">
                  <div
                    role="rowheader"
                    className={cn(
                      "flex items-center justify-end pr-2 text-[11px] leading-none whitespace-nowrap tabular-nums text-muted",
                      !showLabel && "text-transparent",
                    )}
                  >
                    {rowLabels[r]}
                    {row.fold > 0 && (
                      <span
                        title="Clocks go back: this hour happens twice"
                        className="ml-1 rounded bg-warning-soft px-1 text-[10px] font-medium text-warning"
                      >
                        2nd
                      </span>
                    )}
                  </div>
                  {columns.map((_, i) => {
                    const col = start + i;
                    const slot = layout.cells[col][r];
                    const isCursor = cursor.col === col && cursor.row === r;
                    const edges = cn(
                      "border-r border-b border-border",
                      i === 0 && "border-l",
                      (r === 0 || row.gapBefore) && "border-t",
                      onHour && r > 0 && !row.gapBefore && "border-t border-t-border-strong",
                      r === 0 && i === 0 && "rounded-tl-lg",
                      r === 0 && i === columns.length - 1 && "rounded-tr-lg",
                      r === layout.rows.length - 1 && i === 0 && "rounded-bl-lg",
                      r === layout.rows.length - 1 && i === columns.length - 1 && "rounded-br-lg",
                    );
                    if (slot < 0) {
                      return (
                        <div
                          key={col}
                          role="gridcell"
                          aria-disabled
                          aria-label="Not a time in this event"
                          data-cell=""
                          data-col={col}
                          data-row={r}
                          tabIndex={isCursor ? 0 : -1}
                          onFocus={() => setCursor({ col, row: r })}
                          className={cn("cell-void h-7 bg-surface-muted/50 sm:h-6", edges)}
                        />
                      );
                    }
                    const appearance = cell(slot);
                    return (
                      <div
                        key={col}
                        role="gridcell"
                        aria-selected={appearance.selected}
                        aria-label={appearance.label}
                        title={appearance.label}
                        data-cell=""
                        data-slot={slot}
                        data-col={col}
                        data-row={r}
                        tabIndex={isCursor ? 0 : -1}
                        onFocus={() => {
                          setCursor({ col, row: r });
                          onCursorChange?.(slot);
                        }}
                        className={cn(
                          "relative flex h-7 items-center justify-center text-[11px] font-medium tabular-nums transition-colors duration-75 sm:h-6",
                          "focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2",
                          edges,
                          appearance.className,
                        )}
                      >
                        {appearance.content}
                      </div>
                    );
                  })}
                </div>
              </Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PagerButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-8 cursor-pointer place-items-center rounded-lg border border-border bg-surface text-foreground shadow-xs transition hover:bg-surface-muted disabled:cursor-default disabled:opacity-40"
    >
      {children}
    </button>
  );
}
