import "server-only";
import { AppError } from "@/lib/errors";
import { adminTokenSchema } from "@/lib/validation";
import { findEventByAdminToken, type EventRow } from "./events";

/** The organizer is whoever holds the admin link; there are no accounts. */
export async function findEventForAdmin(rawToken: string): Promise<EventRow | null> {
  const token = adminTokenSchema.safeParse(rawToken);
  return token.success ? findEventByAdminToken(token.data) : null;
}

export async function requireAdminEvent(rawToken: string): Promise<EventRow> {
  const event = await findEventForAdmin(rawToken);
  if (!event) throw new AppError("NOT_FOUND", "This admin link is invalid or the event was deleted");
  return event;
}
