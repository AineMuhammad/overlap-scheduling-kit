import "server-only";
import { eq } from "drizzle-orm";
import { Temporal } from "temporal-polyfill";
import { db, type Queryable } from "@/db";
import { events } from "@/db/schema";
import { AppError, isUniqueViolation } from "@/lib/errors";
import type { PublicEvent } from "@/lib/snapshot-types";
import { generateSlots, isContiguous, type GridSpec } from "@/lib/slots";
import type { CreateEventInput } from "@/lib/validation";
import { notifyEventChanged } from "./realtime/notify";
import { hashToken, randomSlug, randomToken } from "./tokens";

export type EventRow = typeof events.$inferSelect;

function gridSpecOf(event: EventRow): GridSpec {
  return {
    timeZone: event.timeZone,
    startDate: event.startDate,
    endDate: event.endDate,
    dayStartMinutes: event.dayStartMinutes,
    dayEndMinutes: event.dayEndMinutes,
    slotMinutes: event.slotMinutes,
  };
}

// The grid never changes after creation, so slot lists are safe to memoize per event.
const slotCache = new Map<string, number[]>();
const SLOT_CACHE_SIZE = 500;

/** Start instants (epoch ms) of every slot in the event's grid. */
export function eventSlots(event: EventRow): number[] {
  let slots = slotCache.get(event.id);
  if (!slots) {
    slots = generateSlots(gridSpecOf(event));
    if (slotCache.size >= SLOT_CACHE_SIZE) slotCache.delete(slotCache.keys().next().value!);
    slotCache.set(event.id, slots);
  }
  return slots;
}

export function toPublicEvent(event: EventRow): PublicEvent {
  return {
    slug: event.slug,
    title: event.title,
    description: event.description,
    timeZone: event.timeZone,
    startDate: event.startDate,
    endDate: event.endDate,
    dayStartMinutes: event.dayStartMinutes,
    dayEndMinutes: event.dayEndMinutes,
    slotMinutes: event.slotMinutes,
    durationMinutes: event.durationMinutes,
    final:
      event.finalStartAt && event.finalEndAt
        ? { startMs: event.finalStartAt.getTime(), endMs: event.finalEndAt.getTime() }
        : null,
  };
}

/** Creates an event and returns it with its admin token, which is never stored in plain text. */
export async function createEvent(
  input: CreateEventInput,
  { now = Date.now(), database = db }: { now?: number; database?: Queryable } = {},
): Promise<{ event: EventRow; adminToken: string }> {
  const today = Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(input.timeZone).toPlainDate();
  if (Temporal.PlainDate.compare(Temporal.PlainDate.from(input.endDate), today) < 0) {
    throw new AppError("VALIDATION", "Pick dates from today onwards", { endDate: "Pick dates from today onwards" });
  }
  if (generateSlots(input).length === 0) {
    throw new AppError("VALIDATION", "Those dates and hours don't contain a single slot", {
      dayEndMinutes: "Those dates and hours don't contain a single slot",
    });
  }

  const adminToken = randomToken();
  for (let attempt = 0; ; attempt++) {
    try {
      const [event] = await database
        .insert(events)
        .values({ ...input, slug: randomSlug(), adminTokenHash: hashToken(adminToken) })
        .returning();
      return { event, adminToken };
    } catch (error) {
      // A slug collision is astronomically unlikely; retry rather than fail.
      if (!isUniqueViolation(error) || attempt >= 2) throw error;
    }
  }
}

export async function findEventBySlug(slug: string, database: Queryable = db): Promise<EventRow | null> {
  const [event] = await database.select().from(events).where(eq(events.slug, slug));
  return event ?? null;
}

export async function findEventByAdminToken(adminToken: string, database: Queryable = db): Promise<EventRow | null> {
  const [event] = await database.select().from(events).where(eq(events.adminTokenHash, hashToken(adminToken)));
  return event ?? null;
}

export async function updateEventDetails(
  event: EventRow,
  input: { title: string; description: string | null; durationMinutes: number },
): Promise<EventRow> {
  const window = event.dayEndMinutes - event.dayStartMinutes;
  if (input.durationMinutes % event.slotMinutes !== 0 || input.durationMinutes > window) {
    throw new AppError("VALIDATION", "Pick a meeting length that fits the grid", {
      durationMinutes: "Pick a meeting length that fits the grid",
    });
  }
  return db.transaction(async (tx) => {
    const [updated] = await tx.update(events).set(input).where(eq(events.id, event.id)).returning();
    if (!updated) throw new AppError("NOT_FOUND", "This event no longer exists");
    await notifyEventChanged(tx, event.id);
    return updated;
  });
}

/** Locks in the meeting: `durationMinutes` of back-to-back slots starting at `startSlot`. */
export async function finalizeEvent(event: EventRow, startSlot: number): Promise<EventRow> {
  const slots = eventSlots(event);
  const length = event.durationMinutes / event.slotMinutes;
  if (!isContiguous(slots, startSlot, length, event.slotMinutes)) {
    throw new AppError("VALIDATION", "That time doesn't leave room for the whole meeting");
  }
  const finalStartAt = new Date(slots[startSlot]);
  const finalEndAt = new Date(slots[startSlot] + event.durationMinutes * 60_000);

  return db.transaction(async (tx) => {
    const [updated] = await tx.update(events).set({ finalStartAt, finalEndAt }).where(eq(events.id, event.id)).returning();
    if (!updated) throw new AppError("NOT_FOUND", "This event no longer exists");
    await notifyEventChanged(tx, event.id);
    return updated;
  });
}

export async function clearFinalTime(event: EventRow): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.update(events).set({ finalStartAt: null, finalEndAt: null }).where(eq(events.id, event.id));
    await notifyEventChanged(tx, event.id);
  });
}

/** Deletes the event and, by cascade, every response. Open pages are told it's gone. */
export async function deleteEvent(event: EventRow): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(events).where(eq(events.id, event.id));
    await notifyEventChanged(tx, event.id);
  });
}
