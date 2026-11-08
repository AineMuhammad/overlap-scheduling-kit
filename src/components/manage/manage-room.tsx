"use client";

import { useMemo, useState, useTransition } from "react";
import { clearFinalTimeAction, finalizeEventAction, removeParticipantAction } from "@/actions/organizer";
import { useLiveEvent } from "@/hooks/use-live-event";
import type { ActionResult } from "@/lib/action-result";
import { useViewerTimeZone } from "@/hooks/use-viewer-time-zone";
import { formatRange } from "@/lib/format";
import { layoutGrid } from "@/lib/grid-layout";
import type { TimeWindow } from "@/lib/overlap";
import { isContiguous } from "@/lib/slots";
import type { EventSnapshot } from "@/lib/snapshot-types";
import { BestTimes } from "../event/best-times";
import { EventGone } from "../event/event-gone";
import { EventHeader } from "../event/event-header";
import { FinalTimeCard } from "../event/final-time-card";
import { GridSkeleton } from "../event/grid-skeleton";
import { LiveIndicator } from "../event/live-indicator";
import { Responses } from "../event/responses";
import { SlotDetails } from "../event/slot-details";
import { ViewerZonePicker } from "../event/time-zone-picker";
import { slotsBetween, useGroup } from "../event/use-group";
import { HeatLegend, HeatmapGrid } from "../grid/heatmap-grid";
import { CheckIcon, LockIcon, SparkleIcon, TrashIcon, UsersIcon } from "../icons";
import { Button } from "../ui/button";
import { Alert, Card } from "../ui/feedback";
import { DangerZone } from "./danger-zone";
import { EditDetailsForm } from "./edit-details-form";
import { ShareCard } from "./share-card";

type ManageRoomProps = { adminToken: string; slots: number[]; initialSnapshot: EventSnapshot; justCreated: boolean };

/** The organizer's page: share links, live heatmap, pick and publish the final time. */
export function ManageRoom({ adminToken, slots, initialSnapshot, justCreated }: ManageRoomProps) {
  const slug = initialSnapshot.event.slug;
  const { timeZone, setTimeZone, detected } = useViewerTimeZone();
  const { snapshot, status, gone, accept } = useLiveEvent(slug, initialSnapshot);
  const { event } = snapshot;
  const group = useGroup(snapshot, slots, null);
  const layout = useMemo(() => (timeZone ? layoutGrid(slots, timeZone, event.slotMinutes) : null), [slots, timeZone, event.slotMinutes]);

  const [firstColumn, setFirstColumn] = useState(0);
  const [inspected, setInspected] = useState<number | null>(null);
  const [hovered, setHovered] = useState<TimeWindow | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [error, setError] = useState<string>();
  const [deleted, setDeleted] = useState(false);
  const [pending, startTransition] = useTransition();

  const length = event.durationMinutes / event.slotMinutes;
  const slotMs = event.slotMinutes * 60_000;
  const pickValid = pick !== null && isContiguous(slots, pick, length, event.slotMinutes);
  const pickWindow = pick !== null ? { startMs: slots[pick], endMs: slots[pick] + event.durationMinutes * 60_000 } : null;
  const pickAvailable = pick !== null && pickValid ? group.people.filter((p) => Array.from({ length }, (_, i) => pick + i).every((s) => p.slots.includes(s))).length : 0;

  const highlight = useMemo(() => {
    if (hovered) return slotsBetween(slots, hovered.startMs, hovered.endMs);
    if (pick !== null) return slotsBetween(slots, slots[pick], slots[pick] + length * slotMs);
    return new Set<number>();
  }, [hovered, pick, slots, length, slotMs]);
  const finalSlots = useMemo(
    () => (event.final ? slotsBetween(slots, event.final.startMs, event.final.endMs) : new Set<number>()),
    [event.final, slots],
  );

  if (gone || deleted) return <EventGone />;

  const origin = timeZone ? window.location.origin : "";
  const shareUrl = `${origin}/e/${slug}`;

  const run = (action: () => Promise<ActionResult<EventSnapshot | null>>, after?: () => void) =>
    startTransition(async () => {
      setError(undefined);
      const result = await action();
      if (!result.ok) return setError(result.error);
      if (result.data) accept(result.data);
      after?.();
    });

  return (
    <div className="flex flex-col gap-6">
      {justCreated && (
        <Alert tone="success" title="Your event is ready">
          Share the participant link with your group. Bookmark this page: it&rsquo;s your private admin link, and there&rsquo;s no
          account to recover it from.
        </Alert>
      )}

      <EventHeader
        event={event}
        eyebrow={
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-strong">
            <LockIcon className="size-3.5" /> Organizer view
          </span>
        }
        aside={<LiveIndicator status={status} />}
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {timeZone && event.final && (
            <FinalTimeCard event={event} timeZone={timeZone} shareUrl={shareUrl}>
              <Button variant="ghost" pending={pending} onClick={() => run(() => clearFinalTimeAction(adminToken))}>
                Change time
              </Button>
            </FinalTimeCard>
          )}

          <Card className="flex flex-col gap-4 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold">{event.final ? "Group availability" : "Pick the final time"}</h2>
                <p className="text-sm text-muted">
                  {event.final
                    ? "Responses keep updating live."
                    : "Choose a suggestion or click any start time on the heatmap, then confirm."}
                </p>
              </div>
              <HeatLegend total={Math.max(group.people.length, 1)} />
            </div>

            {timeZone && <ViewerZonePicker value={timeZone} detected={detected} onChange={setTimeZone} />}

            {!event.final && timeZone && (
              <div className="flex flex-col gap-3">
                <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold">
                  <SparkleIcon className="size-4 text-accent" /> Best times
                </h3>
                <BestTimes
                  windows={group.best}
                  people={group.people}
                  timeZone={timeZone}
                  onHover={setHovered}
                  onChoose={(window) => setPick(window.start)}
                  chosenStart={pick}
                />
              </div>
            )}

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
                  onPick={event.final ? undefined : setPick}
                  firstColumn={firstColumn}
                  onFirstColumnChange={setFirstColumn}
                />
                <SlotDetails slot={inspected} slots={slots} people={group.people} timeZone={timeZone} />
              </>
            ) : (
              <GridSkeleton />
            )}

            {!event.final && pickWindow && timeZone && (
              <div
                className="sticky bottom-3 z-20 flex flex-col gap-3 rounded-xl border border-accent/40 bg-surface p-3 shadow-lift sm:flex-row sm:items-center sm:justify-between"
                data-testid="pick-bar"
              >
                <div className="text-sm">
                  <p className="font-medium">{formatRange(pickWindow.startMs, pickWindow.endMs, timeZone)}</p>
                  <p className={pickValid ? "text-muted" : "text-danger"}>
                    {pickValid
                      ? `${pickAvailable} of ${group.people.length} available for the whole meeting`
                      : "Not enough room for the whole meeting here. Pick an earlier start."}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={() => setPick(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="accent"
                    disabled={!pickValid}
                    pending={pending}
                    onClick={() => run(() => finalizeEventAction(adminToken, pick), () => setPick(null))}
                  >
                    <CheckIcon /> Confirm final time
                  </Button>
                </div>
              </div>
            )}
            {error && <Alert tone="error" title={error} />}
          </Card>
        </div>

        <aside className="flex min-w-0 flex-col gap-6">
          <ShareCard shareUrl={shareUrl} adminUrl={`${origin}/manage/${adminToken}`} slug={slug} ready={Boolean(timeZone)} />

          <Card className="flex flex-col gap-3 p-4 sm:p-5">
            <h2 className="inline-flex items-center gap-2 font-display text-xl font-semibold">
              <UsersIcon className="size-5 text-primary" /> Responses
              <span className="text-base font-normal text-muted">{group.people.length}</span>
            </h2>
            <Responses
              people={group.people}
              inspected={inspected}
              emptyHint="Send the participant link to your group. Their times appear here as they respond."
              action={(person) => (
                <RemoveButton name={person.name} onRemove={() => run(() => removeParticipantAction(adminToken, person.id))} />
              )}
            />
          </Card>

          <EditDetailsForm adminToken={adminToken} event={event} onSaved={accept} />
          <DangerZone adminToken={adminToken} slug={slug} onDeleted={() => setDeleted(true)} />
        </aside>
      </div>
    </div>
  );
}

function RemoveButton({ name, onRemove }: { name: string; onRemove: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (confirming) {
    return (
      <span className="flex gap-1">
        <Button size="sm" variant="danger" onClick={onRemove}>
          Remove
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
          Keep
        </Button>
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      aria-label={`Remove ${name}`}
      title={`Remove ${name}`}
      className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-danger-soft hover:text-danger"
    >
      <TrashIcon />
    </button>
  );
}
