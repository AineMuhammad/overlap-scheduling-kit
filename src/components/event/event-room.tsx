"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { deleteMyResponseAction, leaveEventAction, saveAvailabilityAction } from "@/actions/participant";
import { useAutosave, type SaveStatus } from "@/hooks/use-autosave";
import { useLiveEvent } from "@/hooks/use-live-event";
import { useViewerTimeZone } from "@/hooks/use-viewer-time-zone";
import { cn } from "@/lib/cn";
import { layoutGrid } from "@/lib/grid-layout";
import type { TimeWindow } from "@/lib/overlap";
import type { EventSnapshot } from "@/lib/snapshot-types";
import { HeatLegend, HeatmapGrid } from "../grid/heatmap-grid";
import { PaintGrid } from "../grid/paint-grid";
import { CheckIcon, SpinnerIcon, UsersIcon } from "../icons";
import { Button } from "../ui/button";
import { Alert, Card } from "../ui/feedback";
import { BestTimes } from "./best-times";
import { EventGone } from "./event-gone";
import { EventHeader } from "./event-header";
import { FinalTimeCard } from "./final-time-card";
import { GridSkeleton } from "./grid-skeleton";
import { JoinForm } from "./join-form";
import { LiveIndicator } from "./live-indicator";
import { Responses } from "./responses";
import { SlotDetails } from "./slot-details";
import { ViewerZonePicker } from "./time-zone-picker";
import { slotsBetween, useGroup } from "./use-group";

type Me = { id: string; name: string };

type EventRoomProps = { slots: number[]; initialSnapshot: EventSnapshot; me: Me | null };

/** The participant page: paint your own availability and watch the group's update live. */
export function EventRoom({ slots, initialSnapshot, me }: EventRoomProps) {
  const router = useRouter();
  const slug = initialSnapshot.event.slug;
  const { timeZone, setTimeZone, detected } = useViewerTimeZone();
  const { snapshot, status, gone } = useLiveEvent(slug, initialSnapshot);
  const { event } = snapshot;

  const [mySlots, setMySlots] = useState<ReadonlySet<number>>(
    () => new Set(initialSnapshot.participants.find((p) => p.id === me?.id)?.slots ?? []),
  );
  const autosave = useAutosave(async (value: number[]) => {
    const result = await saveAvailabilityAction(slug, { slots: value, timeZone });
    return result.ok;
  });

  const meView = useMemo(() => (me ? { id: me.id, slots: mySlots } : null), [me, mySlots]);
  const group = useGroup(snapshot, slots, meView);
  const layout = useMemo(() => (timeZone ? layoutGrid(slots, timeZone, event.slotMinutes) : null), [slots, timeZone, event.slotMinutes]);

  const [firstColumn, setFirstColumn] = useState(0);
  const [inspected, setInspected] = useState<number | null>(null);
  const [hovered, setHovered] = useState<TimeWindow | null>(null);
  const [tab, setTab] = useState<"mine" | "group">("mine");

  const highlight = useMemo(() => (hovered ? slotsBetween(slots, hovered.startMs, hovered.endMs) : new Set<number>()), [hovered, slots]);
  const finalSlots = useMemo(
    () => (event.final ? slotsBetween(slots, event.final.startMs, event.final.endMs) : new Set<number>()),
    [event.final, slots],
  );

  if (gone) return <EventGone />;

  const removed = me !== null && !snapshot.participants.some((p) => p.id === me.id);
  const shareUrl = timeZone ? `${window.location.origin}/e/${slug}` : "";

  function paint(next: Set<number>) {
    setMySlots(next);
    autosave.schedule([...next].sort((a, b) => a - b));
  }

  return (
    <div className="flex flex-col gap-6">
      <EventHeader event={event} aside={<LiveIndicator status={status} />} />

      {timeZone && <FinalTimeCard event={event} timeZone={timeZone} shareUrl={shareUrl} />}

      {removed && (
        <Alert
          tone="warning"
          title="Your response was removed by the organizer"
          action={
            <Button size="sm" variant="secondary" onClick={() => router.refresh()}>
              Add it again
            </Button>
          }
        />
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {timeZone ? <ViewerZonePicker value={timeZone} detected={detected} onChange={setTimeZone} /> : <span className="h-9" />}
        <div role="tablist" aria-label="View" className="flex rounded-xl border border-border bg-surface-muted p-1 lg:hidden">
          {(["mine", "group"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              aria-controls={`panel-${value}`}
              onClick={() => setTab(value)}
              className={cn(
                "flex-1 cursor-pointer rounded-lg px-4 py-1.5 text-sm font-medium whitespace-nowrap transition",
                tab === value ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground",
              )}
            >
              {value === "mine" ? "Your times" : `Group (${group.people.length})`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
        <Card id="panel-mine" className={cn("flex flex-col gap-4 p-4 sm:p-5", !me && "lg:self-start", tab !== "mine" && "max-lg:hidden")}>
          {me && !removed ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-semibold">Your availability</h2>
                  <p className="text-sm text-muted">Drag across the times you can make. Start on a filled cell to erase.</p>
                </div>
                <SaveIndicator status={autosave.status} onRetry={autosave.retry} />
              </div>
              {layout && timeZone ? (
                <PaintGrid
                  layout={layout}
                  slots={slots}
                  timeZone={timeZone}
                  selected={mySlots}
                  onChange={paint}
                  firstColumn={firstColumn}
                  onFirstColumnChange={setFirstColumn}
                />
              ) : (
                <GridSkeleton />
              )}
              <MyResponseBar slug={slug} name={me.name} hasSlots={mySlots.size > 0} onClear={() => paint(new Set())} />
            </>
          ) : timeZone ? (
            <JoinForm slug={slug} timeZone={timeZone} />
          ) : (
            <GridSkeleton label="Loading…" />
          )}
        </Card>

        <Card id="panel-group" className={cn("flex flex-col gap-4 p-4 sm:p-5", tab !== "group" && "max-lg:hidden")}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold">Group availability</h2>
              <p className="text-sm text-muted">
                {group.people.length === 0
                  ? "Be the first to respond."
                  : `${group.people.length} ${group.people.length === 1 ? "person has" : "people have"} responded.`}
              </p>
            </div>
            <HeatLegend total={Math.max(group.people.length, 1)} />
          </div>
          {layout && timeZone ? (
            <>
              <HeatmapGrid
                layout={layout}
                slots={slots}
                timeZone={timeZone}
                counts={group.counts}
                total={group.people.length}
                highlight={highlight}
                finalSlots={finalSlots}
                onInspect={setInspected}
                firstColumn={firstColumn}
                onFirstColumnChange={setFirstColumn}
              />
              <SlotDetails slot={inspected} slots={slots} people={group.people} timeZone={timeZone} />
            </>
          ) : (
            <GridSkeleton />
          )}
        </Card>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[3fr_2fr]">
        <Card className="flex flex-col gap-4 p-4 sm:p-5">
          <div>
            <h2 className="font-display text-xl font-semibold">Best times so far</h2>
            <p className="text-sm text-muted">The organizer picks the final time. Suggestions update as people respond.</p>
          </div>
          {timeZone ? (
            <BestTimes windows={group.best} people={group.people} timeZone={timeZone} onHover={setHovered} />
          ) : (
            <GridSkeleton label="Loading suggestions…" />
          )}
        </Card>
        <Card className="flex flex-col gap-3 p-4 sm:p-5">
          <h2 className="inline-flex items-center gap-2 font-display text-xl font-semibold">
            <UsersIcon className="size-5 text-primary" /> Responses
          </h2>
          <Responses
            people={group.people}
            inspected={inspected}
            meId={me?.id}
            emptyHint="Share the link with your group to collect their times."
          />
        </Card>
      </div>
    </div>
  );
}

function SaveIndicator({ status, onRetry }: { status: SaveStatus; onRetry: () => void }) {
  if (status === "error") {
    return (
      <span role="alert" className="inline-flex items-center gap-2 text-sm text-danger">
        Couldn&rsquo;t save.
        <button type="button" onClick={onRetry} className="cursor-pointer font-medium underline underline-offset-4">
          Retry
        </button>
      </span>
    );
  }
  return (
    <span role="status" className="inline-flex h-6 items-center gap-1.5 text-sm text-muted" data-save-status={status}>
      {status === "pending" || status === "saving" ? (
        <>
          <SpinnerIcon className="size-3.5" /> Saving…
        </>
      ) : status === "saved" ? (
        <>
          <CheckIcon className="size-3.5 text-success" /> Saved
        </>
      ) : (
        "Saves automatically"
      )}
    </span>
  );
}

function MyResponseBar({ slug, name, hasSlots, onClear }: { slug: string; name: string; hasSlots: boolean; onClear: () => void }) {
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  const run = (action: (slug: string) => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      const result = await action(slug);
      if (!result.ok) setError(result.error);
      else router.refresh();
    });

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted">
          Responding as <span className="font-medium text-foreground">{name}</span>
        </p>
        <div className="flex flex-wrap gap-1">
          {hasSlots && (
            <Button size="sm" variant="ghost" onClick={onClear}>
              Clear all
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => run(leaveEventAction)} disabled={pending}>
            Not you?
          </Button>
          {confirmDelete ? (
            <>
              <Button size="sm" variant="danger" pending={pending} onClick={() => run(deleteMyResponseAction)}>
                Delete my response
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                Keep
              </Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(true)}>
              Remove me
            </Button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
