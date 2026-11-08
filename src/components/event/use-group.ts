"use client";

import { useMemo } from "react";
import { countBySlot, findBestWindows } from "@/lib/overlap";
import type { EventSnapshot, ParticipantView } from "@/lib/snapshot-types";

/**
 * Everyone's availability, with the viewer's own row replaced by their local (possibly
 * unsaved) selection so the heatmap reacts the instant they paint.
 */
export function useGroup(snapshot: EventSnapshot, slots: readonly number[], me: { id: string; slots: ReadonlySet<number> } | null) {
  return useMemo(() => {
    const people: ParticipantView[] = snapshot.participants.map((person) =>
      me && person.id === me.id ? { ...person, slots: [...me.slots] } : person,
    );
    const counts = countBySlot(slots.length, people);
    const best = findBestWindows({
      slots,
      slotMinutes: snapshot.event.slotMinutes,
      durationMinutes: snapshot.event.durationMinutes,
      people,
      limit: 5,
    });
    return { people, counts, best };
  }, [snapshot, slots, me]);
}

/** Slot indices covered by `[startMs, endMs)`. */
export function slotsBetween(slots: readonly number[], startMs: number, endMs: number): Set<number> {
  const covered = new Set<number>();
  slots.forEach((ms, index) => {
    if (ms >= startMs && ms < endMs) covered.add(index);
  });
  return covered;
}
