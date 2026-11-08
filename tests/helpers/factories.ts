import { sql } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import type { CreateEventInput } from "@/lib/validation";
import { createEvent, type EventRow } from "@/server/events";
import { joinEvent, type ParticipantRow } from "@/server/participants";

export async function resetDatabase(): Promise<void> {
  await db.execute(sql`truncate table availability, participants, events restart identity cascade`);
}

export const baseEventInput: CreateEventInput = {
  title: "Design review",
  description: null,
  timeZone: "America/New_York",
  startDate: "2030-03-04",
  endDate: "2030-03-06",
  dayStartMinutes: 9 * 60,
  dayEndMinutes: 12 * 60,
  slotMinutes: 30,
  durationMinutes: 60,
};

export async function createTestEvent(overrides: Partial<CreateEventInput> = {}) {
  return createEvent({ ...baseEventInput, ...overrides }, { now: Date.UTC(2030, 0, 1) });
}

/** Inserts an event directly, bypassing the "dates from today onwards" rule. */
export async function insertPastEvent(overrides: Partial<typeof events.$inferInsert> = {}): Promise<EventRow> {
  const [event] = await db
    .insert(events)
    .values({ ...baseEventInput, slug: `past${Math.random().toString(36).slice(2, 10)}`, adminTokenHash: crypto.randomUUID(), ...overrides })
    .returning();
  return event;
}

export async function joinMany(event: EventRow, names: string[]): Promise<ParticipantRow[]> {
  const joined: ParticipantRow[] = [];
  for (const name of names) joined.push((await joinEvent(event, name, "Europe/London")).participant);
  return joined;
}
