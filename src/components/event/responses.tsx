"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { ParticipantView } from "@/lib/snapshot-types";
import { timeZoneCity } from "@/lib/time-zones";
import { UsersIcon } from "../icons";
import { EmptyState } from "../ui/feedback";

type Person = ParticipantView;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts.at(-1)![0] : "")).toUpperCase();
}

/** Everyone who responded. While a slot is inspected, people who can't make it fade out. */
export function Responses({
  people,
  inspected,
  meId,
  action,
  emptyHint,
}: {
  people: Person[];
  inspected: number | null;
  meId?: string | null;
  action?: (person: Person) => ReactNode;
  emptyHint: ReactNode;
}) {
  if (people.length === 0) {
    return (
      <EmptyState icon={<UsersIcon className="size-5" />} title="Waiting for responses">
        {emptyHint}
      </EmptyState>
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-border" aria-label="Responses">
      {people.map((person) => {
        const away = inspected !== null && !person.slots.includes(inspected);
        return (
          <li key={person.id} className={cn("flex items-center gap-3 py-2.5 transition-opacity", away && "opacity-40")}>
            <span
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary"
            >
              {initials(person.name)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium">
                {person.name}
                {person.id === meId && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}
              </span>
              <span className="truncate text-xs text-muted">
                {person.slots.length === 0 ? "No times yet" : `${person.slots.length} ${person.slots.length === 1 ? "slot" : "slots"}`}
                {person.timeZone && ` · ${timeZoneCity(person.timeZone)}`}
              </span>
            </span>
            {action?.(person)}
          </li>
        );
      })}
    </ul>
  );
}
