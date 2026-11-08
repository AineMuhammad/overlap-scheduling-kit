"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { subscribeStorage } from "@/lib/browser-storage";
import { parseRecentEvents, readRecentEventsRaw } from "@/lib/recent-events";
import { ArrowRightIcon, LockIcon } from "../icons";

/** Admin links for events created in this browser. Renders nothing if there are none. */
export function RecentEvents() {
  const raw = useSyncExternalStore(subscribeStorage, readRecentEventsRaw, () => null);
  const events = useMemo(() => parseRecentEvents(raw), [raw]);
  if (events.length === 0) return null;

  return (
    <section aria-labelledby="recent-title" className="flex flex-col gap-3">
      <h2 id="recent-title" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted">
        <LockIcon className="size-3.5" /> Events you created on this device
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {events.map((event) => (
          <li key={event.slug}>
            <Link
              href={event.adminPath}
              className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-card transition hover:border-primary/40"
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{event.title}</span>
                <span className="text-xs text-muted">
                  Created {new Date(event.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                </span>
              </span>
              <ArrowRightIcon className="size-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
