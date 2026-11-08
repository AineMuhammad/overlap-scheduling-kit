"use client";

import { cn } from "@/lib/cn";
import { formatSlot } from "@/lib/format";
import type { GridLayout } from "@/lib/grid-layout";
import { heatLevel } from "@/lib/overlap";
import { TimeGrid } from "./time-grid";

const HEAT = ["bg-heat-0", "bg-heat-1", "bg-heat-2", "bg-heat-3", "bg-heat-4", "bg-heat-5"];

type HeatmapGridProps = {
  layout: GridLayout;
  slots: readonly number[];
  timeZone: string;
  counts: readonly number[];
  total: number;
  /** Slots drawn with an accent outline, e.g. a hovered suggestion or the final time. */
  highlight: ReadonlySet<number>;
  /** Slots of the confirmed final time. */
  finalSlots: ReadonlySet<number>;
  /** Hover, focus or tap on a slot (null when the pointer leaves). */
  onInspect: (slot: number | null) => void;
  /** Clicking a slot; the organizer uses this to pick the final time. */
  onPick?: (slot: number) => void;
  firstColumn: number;
  onFirstColumnChange: (column: number) => void;
};

/** Group availability: each cell's colour and number show how many people can make it. */
export function HeatmapGrid({
  layout,
  slots,
  timeZone,
  counts,
  total,
  highlight,
  finalSlots,
  onInspect,
  onPick,
  firstColumn,
  onFirstColumnChange,
}: HeatmapGridProps) {
  const slotOf = (event: { target: EventTarget }) => {
    const value = (event.target as Element).closest<HTMLElement>("[data-slot]")?.dataset.slot;
    return value === undefined ? null : Number(value);
  };

  return (
    <TimeGrid
      layout={layout}
      slots={slots}
      timeZone={timeZone}
      label={onPick ? "Group availability. Select a time to make it the final time." : "Group availability"}
      firstColumn={firstColumn}
      onFirstColumnChange={onFirstColumnChange}
      onCursorChange={(slot) => onInspect(slot >= 0 ? slot : null)}
      onActivate={(slot) => (onPick ? onPick(slot) : onInspect(slot))}
      bodyProps={{
        onPointerOver: (event) => {
          if (event.pointerType === "mouse") onInspect(slotOf(event));
        },
        onPointerLeave: (event) => {
          if (event.pointerType === "mouse") onInspect(null);
        },
        onClick: (event) => {
          const slot = slotOf(event);
          if (slot === null) return;
          onInspect(slot);
          onPick?.(slot);
        },
      }}
      cell={(slot) => {
        const count = counts[slot] ?? 0;
        const level = heatLevel(count, total);
        const isFinal = finalSlots.has(slot);
        return {
          selected: highlight.has(slot) || isFinal,
          label: `${formatSlot(slots[slot], timeZone)}: ${count} of ${total} available`,
          content: count > 0 ? count : null,
          className: cn(
            HEAT[level],
            level >= 4 ? "text-on-heat" : "text-foreground/75",
            onPick ? "cursor-pointer" : "cursor-default",
            "hover:brightness-95 focus-visible:outline-accent dark:hover:brightness-110",
            isFinal && "z-[1] outline-2 -outline-offset-2 outline-accent",
            !isFinal && highlight.has(slot) && "z-[1] outline-2 -outline-offset-2 outline-dashed outline-accent",
          ),
        };
      }}
    />
  );
}

/** Colour key for the heatmap: none → everyone. */
export function HeatLegend({ total }: { total: number }) {
  return (
    <div className="flex items-center gap-2 text-xs whitespace-nowrap text-muted">
      <span>0/{total}</span>
      <span className="flex overflow-hidden rounded-md border border-border">
        {HEAT.map((className) => (
          <span key={className} className={cn("h-3 w-5", className)} />
        ))}
      </span>
      <span>{total}/{total} available</span>
    </div>
  );
}
