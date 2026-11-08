"use client";

import { formatSlot } from "@/lib/format";
import { whoCanMake, type Availability } from "@/lib/overlap";

/** Who can and can't make the slot under the pointer or keyboard cursor. */
export function SlotDetails({ slot, slots, people, timeZone }: { slot: number | null; slots: readonly number[]; people: Availability[]; timeZone: string }) {
  if (slot === null || people.length === 0) {
    return (
      <p className="min-h-12 rounded-xl bg-surface-muted px-3 py-2.5 text-sm text-muted" aria-live="polite">
        {people.length === 0 ? "Nobody has responded yet." : "Hover over or tap a time to see who can make it."}
      </p>
    );
  }
  const { available, unavailable } = whoCanMake(slot, people);
  return (
    <div className="min-h-12 rounded-xl bg-surface-muted px-3 py-2.5 text-sm" aria-live="polite" data-testid="slot-details">
      <p className="font-medium">
        {formatSlot(slots[slot], timeZone)}{" "}
        <span className="font-normal text-muted">
          · {available.length} of {people.length} available
        </span>
      </p>
      {available.length > 0 && <p className="text-foreground/85">{available.map((p) => p.name).join(", ")}</p>}
      {unavailable.length > 0 && (
        <p className="text-muted">
          <span className="sr-only">Unavailable: </span>
          <span className="line-through decoration-muted/50">{unavailable.map((p) => p.name).join(", ")}</span>
        </p>
      )}
    </div>
  );
}
