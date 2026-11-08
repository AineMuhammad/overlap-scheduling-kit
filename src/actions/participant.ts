"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { AppError } from "@/lib/errors";
import { fieldErrors, participantNameSchema, slotIndicesSchema, timeZoneSchema } from "@/lib/validation";
import { eventSlots } from "@/server/events";
import {
  findEventByRawSlug,
  forgetParticipant,
  rememberParticipant,
  requireParticipant,
} from "@/server/participant-session";
import { joinEvent, removeParticipant, saveAvailability } from "@/server/participants";
import { runAction } from "./run-action";

const optionalTimeZone = timeZoneSchema.nullable().catch(null);

const joinSchema = z.object({ name: participantNameSchema, timeZone: optionalTimeZone });

export async function joinEventAction(slug: string, input: unknown): Promise<ActionResult<{ participantId: string }>> {
  return runAction(async () => {
    const event = await findEventByRawSlug(slug);
    if (!event) throw new AppError("NOT_FOUND", "This event no longer exists");
    const parsed = joinSchema.safeParse(input);
    if (!parsed.success) throw new AppError("VALIDATION", "Please check your name", fieldErrors(parsed.error));

    const { participant, token } = await joinEvent(event, parsed.data.name, parsed.data.timeZone);
    await rememberParticipant(event.slug, token);
    return { participantId: participant.id };
  });
}

export async function saveAvailabilityAction(slug: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const { event, participant } = await requireParticipant(slug);
    const parsed = z
      .object({ slots: slotIndicesSchema(eventSlots(event).length), timeZone: optionalTimeZone })
      .safeParse(input);
    if (!parsed.success) throw new AppError("VALIDATION", "Some of those times aren't part of this event");
    await saveAvailability(event, participant.id, parsed.data.slots, parsed.data.timeZone);
    return null;
  });
}

/** Signs this browser out of the event; the response stays. */
export async function leaveEventAction(slug: string): Promise<ActionResult> {
  return runAction(async () => {
    await forgetParticipant(slug);
    return null;
  });
}

/** Deletes this browser's response entirely. */
export async function deleteMyResponseAction(slug: string): Promise<ActionResult> {
  return runAction(async () => {
    const { event, participant } = await requireParticipant(slug);
    await removeParticipant(event, participant.id);
    await forgetParticipant(event.slug);
    return null;
  });
}
