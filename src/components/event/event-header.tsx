"use client";

import type { ReactNode } from "react";
import { useIsClient } from "@/hooks/use-is-client";
import { formatDateRange, formatDayWindow, formatDuration, formatZoneOffset } from "@/lib/format";
import type { PublicEvent } from "@/lib/snapshot-types";
import { timeZoneCity } from "@/lib/time-zones";
import { CalendarIcon, ClockIcon, GlobeIcon } from "../icons";

/** Title, description and the event's grid facts, stated in the organizer's zone. */
export function EventHeader({ event, eyebrow, aside }: { event: PublicEvent; eyebrow?: ReactNode; aside?: ReactNode }) {
  // Server and hydration render in a fixed locale; then switch to the browser's own.
  const locale = useIsClient() ? undefined : "en-US";
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-col gap-2">
        {eyebrow}
        <h1 className="font-display text-3xl font-semibold text-balance break-words sm:text-4xl">{event.title}</h1>
        {event.description && <p className="max-w-2xl whitespace-pre-line text-muted">{event.description}</p>}
        <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
          <li className="inline-flex items-center gap-1.5">
            <CalendarIcon className="size-4" />
            {formatDateRange(event.startDate, event.endDate, locale)}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <ClockIcon className="size-4" />
            {formatDayWindow(event.dayStartMinutes, event.dayEndMinutes, locale)} · {formatDuration(event.durationMinutes)} meeting
          </li>
          <li className="inline-flex items-center gap-1.5">
            <GlobeIcon className="size-4" />
            Organizer in {timeZoneCity(event.timeZone)} ({formatZoneOffset(event.timeZone)})
          </li>
        </ul>
      </div>
      {aside && <div className="flex shrink-0 items-center gap-2">{aside}</div>}
    </div>
  );
}
