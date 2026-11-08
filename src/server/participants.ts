import "server-only";
import { and, count, eq } from "drizzle-orm";
import { limits } from "@/config";
import { db } from "@/db";
import { availability, participants } from "@/db/schema";
import { AppError, isUniqueViolation } from "@/lib/errors";
import { nameKey } from "@/lib/validation";
import { eventSlots, type EventRow } from "./events";
import { notifyEventChanged } from "./realtime/notify";
import { hashToken, randomToken } from "./tokens";

export type ParticipantRow = typeof participants.$inferSelect;

/** Adds a named participant and returns the secret for their cookie. */
export async function joinEvent(
  event: EventRow,
  name: string,
  timeZone: string | null,
): Promise<{ participant: ParticipantRow; token: string }> {
  const token = randomToken();
  try {
    return await db.transaction(async (tx) => {
      const [{ total }] = await tx.select({ total: count() }).from(participants).where(eq(participants.eventId, event.id));
      if (total >= limits.maxParticipants) {
        throw new AppError("EVENT_FULL", "This event has reached its participant limit");
      }
      const [participant] = await tx
        .insert(participants)
        .values({ eventId: event.id, name, nameKey: nameKey(name), tokenHash: hashToken(token), timeZone })
        .returning();
      await notifyEventChanged(tx, event.id);
      return { participant, token };
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      const message = `Someone called “${name}” has already responded. Add an initial or nickname.`;
      throw new AppError("NAME_TAKEN", message, { name: message });
    }
    throw error;
  }
}

export async function findParticipantByToken(eventId: string, token: string): Promise<ParticipantRow | null> {
  const [participant] = await db
    .select()
    .from(participants)
    .where(and(eq(participants.eventId, eventId), eq(participants.tokenHash, hashToken(token))));
  return participant ?? null;
}

/** Replaces a participant's whole answer. Idempotent, so retries and races are harmless. */
export async function saveAvailability(
  event: EventRow,
  participantId: string,
  slotIndices: readonly number[],
  timeZone: string | null,
): Promise<void> {
  const slots = eventSlots(event);
  const instants = slotIndices.map((index) => {
    if (!Number.isInteger(index) || index < 0 || index >= slots.length) {
      throw new AppError("VALIDATION", "Some of those times aren't part of this event");
    }
    return new Date(slots[index]);
  });

  await db.transaction(async (tx) => {
    // Locks the participant row, so concurrent saves from two tabs apply one after the other.
    const [participant] = await tx
      .update(participants)
      .set({ updatedAt: new Date(), ...(timeZone ? { timeZone } : {}) })
      .where(and(eq(participants.id, participantId), eq(participants.eventId, event.id)))
      .returning({ id: participants.id });
    if (!participant) throw new AppError("NOT_JOINED", "Your response was removed. Join again to add your times.");

    await tx.delete(availability).where(eq(availability.participantId, participantId));
    if (instants.length > 0) {
      await tx.insert(availability).values(instants.map((slotStart) => ({ participantId, slotStart })));
    }
    await notifyEventChanged(tx, event.id);
  });
}

/** Deletes a participant and their availability (organizer moderation or "remove me"). */
export async function removeParticipant(event: EventRow, participantId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(participants).where(and(eq(participants.id, participantId), eq(participants.eventId, event.id)));
    await notifyEventChanged(tx, event.id);
  });
}
