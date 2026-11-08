"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import type { EventSnapshot } from "@/lib/snapshot-types";
import { AppError } from "@/lib/errors";
import { createEventSchema, fieldErrors, updateEventSchema, uuidSchema } from "@/lib/validation";
import { requireAdminEvent } from "@/server/admin-session";
import { clearFinalTime, createEvent, deleteEvent, finalizeEvent, updateEventDetails } from "@/server/events";
import { removeParticipant } from "@/server/participants";
import { buildSnapshot } from "@/server/snapshot";
import { runAction } from "./run-action";

export type CreatedEvent = { slug: string; title: string; adminPath: string };

export async function createEventAction(input: unknown): Promise<ActionResult<CreatedEvent>> {
  return runAction(async () => {
    const parsed = createEventSchema.safeParse(input);
    if (!parsed.success) throw new AppError("VALIDATION", "Please fix the highlighted fields", fieldErrors(parsed.error));
    const { event, adminToken } = await createEvent(parsed.data);
    return { slug: event.slug, title: event.title, adminPath: `/manage/${adminToken}` };
  });
}

// Mutating organizer actions return the fresh snapshot, so the admin view never waits on the stream.

export async function updateEventAction(adminToken: string, input: unknown): Promise<ActionResult<EventSnapshot | null>> {
  return runAction(async () => {
    const event = await requireAdminEvent(adminToken);
    const parsed = updateEventSchema.safeParse(input);
    if (!parsed.success) throw new AppError("VALIDATION", "Please fix the highlighted fields", fieldErrors(parsed.error));
    await updateEventDetails(event, parsed.data);
    return buildSnapshot(event.id);
  });
}

export async function finalizeEventAction(adminToken: string, startSlot: unknown): Promise<ActionResult<EventSnapshot | null>> {
  return runAction(async () => {
    const event = await requireAdminEvent(adminToken);
    const slot = z.number().int().nonnegative().safeParse(startSlot);
    if (!slot.success) throw new AppError("VALIDATION", "Pick a time first");
    await finalizeEvent(event, slot.data);
    return buildSnapshot(event.id);
  });
}

export async function clearFinalTimeAction(adminToken: string): Promise<ActionResult<EventSnapshot | null>> {
  return runAction(async () => {
    const event = await requireAdminEvent(adminToken);
    await clearFinalTime(event);
    return buildSnapshot(event.id);
  });
}

export async function removeParticipantAction(adminToken: string, participantId: unknown): Promise<ActionResult<EventSnapshot | null>> {
  return runAction(async () => {
    const event = await requireAdminEvent(adminToken);
    const id = uuidSchema.safeParse(participantId);
    if (!id.success) throw new AppError("NOT_FOUND", "That participant no longer exists");
    await removeParticipant(event, id.data);
    return buildSnapshot(event.id);
  });
}

export async function deleteEventAction(adminToken: string): Promise<ActionResult> {
  return runAction(async () => {
    await deleteEvent(await requireAdminEvent(adminToken));
    return null;
  });
}
