"use client";

import type { ReactNode } from "react";
import { formatLongDate, formatRange, formatTime, formatZoneOffset } from "@/lib/format";
import { googleCalendarUrl } from "@/lib/ics";
import type { PublicEvent } from "@/lib/snapshot-types";
import { timeZoneCity } from "@/lib/time-zones";
import { CalendarIcon, DownloadIcon, ExternalLinkIcon } from "../icons";
import { buttonClasses } from "../ui/button";

/** The confirmed meeting time in the viewer's zone, with calendar buttons. */
export function FinalTimeCard({ event, timeZone, shareUrl, children }: { event: PublicEvent; timeZone: string; shareUrl: string; children?: ReactNode }) {
  if (!event.final) return null;
  const { startMs, endMs } = event.final;
  const organizerDiffers = formatZoneOffset(event.timeZone, startMs) !== formatZoneOffset(timeZone, startMs);

  return (
    <section
      aria-labelledby="final-time-title"
      className="relative overflow-hidden rounded-card border border-accent/30 bg-surface shadow-lift"
      data-testid="final-time"
    >
      <div aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-accent" />
      <div className="flex flex-col gap-5 p-5 pl-7 sm:flex-row sm:items-center sm:justify-between sm:p-6 sm:pl-8">
        <div className="flex flex-col gap-1">
          <p id="final-time-title" className="text-xs font-semibold tracking-wider text-accent-strong uppercase">
            It&rsquo;s decided
          </p>
          <p className="font-display text-2xl font-semibold sm:text-3xl">{formatLongDate(startMs, timeZone)}</p>
          <p className="text-lg tabular-nums">
            {formatTime(startMs, timeZone)} – {formatTime(endMs, timeZone)}{" "}
            <span className="text-sm text-muted">
              {timeZoneCity(timeZone)} ({formatZoneOffset(timeZone, startMs)})
            </span>
          </p>
          {organizerDiffers && (
            <p className="text-sm text-muted">
              Organizer&rsquo;s time: {formatRange(startMs, endMs, event.timeZone)} in {timeZoneCity(event.timeZone)}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/events/${event.slug}/ics`} download className={buttonClasses({ variant: "accent" })}>
            <DownloadIcon /> Download .ics
          </a>
          <a
            href={googleCalendarUrl({ title: event.title, description: event.description, url: shareUrl, startMs, endMs })}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: "secondary" })}
          >
            <CalendarIcon /> Google Calendar <ExternalLinkIcon className="size-3.5 text-muted" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
          {children}
        </div>
      </div>
    </section>
  );
}
