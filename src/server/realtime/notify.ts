import { sql } from "drizzle-orm";
import type { Queryable } from "@/db";

export const EVENT_CHANGED_CHANNEL = "ov_event_changed";

/**
 * Tells every server instance that an event's live state changed. Called inside the
 * mutation's transaction: Postgres only delivers the notification if the transaction commits.
 */
export async function notifyEventChanged(database: Queryable, eventId: string): Promise<void> {
  await database.execute(sql`select pg_notify(${EVENT_CHANGED_CHANNEL}, ${eventId})`);
}
