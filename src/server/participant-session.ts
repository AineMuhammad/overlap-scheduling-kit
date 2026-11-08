import "server-only";
import { cookies } from "next/headers";
import { participantCookie } from "@/config";
import { AppError } from "@/lib/errors";
import { slugSchema } from "@/lib/validation";
import { findEventBySlug, type EventRow } from "./events";
import { findParticipantByToken, type ParticipantRow } from "./participants";

/**
 * Participants have no account. Joining an event puts a random token in an httpOnly
 * cookie scoped to that event; the database stores only its hash.
 */
export async function getCurrentParticipant(event: EventRow): Promise<ParticipantRow | null> {
  const token = (await cookies()).get(participantCookie.name(event.slug))?.value;
  return token ? findParticipantByToken(event.id, token) : null;
}

export async function rememberParticipant(slug: string, token: string): Promise<void> {
  (await cookies()).set(participantCookie.name(slug), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: participantCookie.maxAgeSeconds,
  });
}

export async function forgetParticipant(slug: string): Promise<void> {
  (await cookies()).delete({ name: participantCookie.name(slug), path: "/" });
}

export async function findEventByRawSlug(rawSlug: string): Promise<EventRow | null> {
  const slug = slugSchema.safeParse(rawSlug);
  return slug.success ? findEventBySlug(slug.data) : null;
}

/** Resolves the event and the participant making this request, or throws. */
export async function requireParticipant(rawSlug: string): Promise<{ event: EventRow; participant: ParticipantRow }> {
  const event = await findEventByRawSlug(rawSlug);
  if (!event) throw new AppError("NOT_FOUND", "This event no longer exists");
  const participant = await getCurrentParticipant(event);
  if (!participant) throw new AppError("NOT_JOINED", "Add your name first");
  return { event, participant };
}
