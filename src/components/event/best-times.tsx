"use client";

import { cn } from "@/lib/cn";
import { formatRange } from "@/lib/format";
import type { Availability, TimeWindow } from "@/lib/overlap";
import { SparkleIcon } from "../icons";
import { EmptyState } from "../ui/feedback";

type BestTimesProps = {
  windows: TimeWindow[];
  people: Availability[];
  timeZone: string;
  onHover: (window: TimeWindow | null) => void;
  /** Organizer only: choose a suggestion as the final time. */
  onChoose?: (window: TimeWindow) => void;
  chosenStart?: number | null;
};

export function BestTimes({ windows, people, timeZone, onHover, onChoose, chosenStart }: BestTimesProps) {
  if (people.length === 0 || windows.length === 0) {
    return (
      <EmptyState icon={<SparkleIcon className="size-5" />} title={people.length === 0 ? "No responses yet" : "No overlap yet"}>
        {people.length === 0
          ? "Suggestions appear here as soon as people add their availability."
          : "Nobody is free for a whole meeting at the same time yet."}
      </EmptyState>
    );
  }

  const names = new Map(people.map((person) => [person.id, person.name]));

  return (
    <ol className="flex flex-col gap-2" aria-label="Best times">
      {windows.map((window, rank) => {
        const everyone = window.availableIds.length === people.length;
        const chosen = chosenStart === window.start;
        const available = window.availableIds.map((id) => names.get(id)).filter(Boolean);
        const body = (
          <>
            <span
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums",
                rank === 0 ? "bg-accent-soft text-accent-strong" : "bg-surface-muted text-muted",
              )}
            >
              {rank + 1}
            </span>
            <span className="flex min-w-0 flex-1 flex-col text-left">
              <span className="font-medium">{formatRange(window.startMs, window.endMs, timeZone)}</span>
              <span className="truncate text-sm text-muted">
                {available.join(", ")}
              </span>
            </span>
            <span
              className={cn(
                "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums",
                everyone ? "bg-success-soft text-success" : "bg-primary-soft text-primary",
              )}
            >
              {window.availableIds.length}/{people.length}
            </span>
          </>
        );
        const common = {
          onMouseEnter: () => onHover(window),
          onMouseLeave: () => onHover(null),
          onFocus: () => onHover(window),
          onBlur: () => onHover(null),
        };
        return (
          <li key={window.start}>
            {onChoose ? (
              <button
                type="button"
                {...common}
                onClick={() => onChoose(window)}
                aria-pressed={chosen}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition",
                  chosen ? "border-accent bg-accent-soft/60" : "border-border bg-surface hover:border-accent/50 hover:bg-accent-soft/30",
                )}
              >
                {body}
              </button>
            ) : (
              <div tabIndex={0} {...common} className="flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5">
                {body}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
