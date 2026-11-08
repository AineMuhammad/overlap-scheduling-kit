import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { availability, events, participants } from "@/db/schema";
import type { EventSnapshot } from "@/lib/snapshot-types";
import { eventSlots, toPublicEvent } from "./events";

/**
 * The live state of an event, or null if it was deleted. One REPEATABLE READ transaction,
 * so participants and their availability always reflect the same moment.
 */
export async function buildSnapshot(eventId: string): Promise<EventSnapshot | null> {
  return db.transaction(
    async (tx) => {
      const [{ version }] = await tx.execute<{ version: string }>(sql`select nextval('snapshot_version') as version`);
      const [event] = await tx.select().from(events).where(eq(events.id, eventId));
      if (!event) return null;

      const [people, rows] = await Promise.all([
        tx
          .select({ id: participants.id, name: participants.name, timeZone: participants.timeZone })
          .from(participants)
          .where(eq(participants.eventId, eventId))
          .orderBy(asc(participants.createdAt), asc(participants.id)),
        tx
          .select({ participantId: availability.participantId, slotStart: availability.slotStart })
          .from(availability)
          .innerJoin(participants, eq(participants.id, availability.participantId))
          .where(eq(participants.eventId, eventId))
          .orderBy(asc(availability.slotStart)),
      ]);

      const indexByInstant = new Map(eventSlots(event).map((ms, index) => [ms, index]));
      const slotsByPerson = new Map(people.map((person) => [person.id, [] as number[]]));
      for (const row of rows) {
        const index = indexByInstant.get(row.slotStart.getTime());
        if (index !== undefined) slotsByPerson.get(row.participantId)?.push(index);
      }

      return {
        version: Number(version),
        event: toPublicEvent(event),
        participants: people.map((person) => ({ ...person, slots: slotsByPerson.get(person.id) ?? [] })),
      };
    },
    { isolationLevel: "repeatable read" },
  );
}
