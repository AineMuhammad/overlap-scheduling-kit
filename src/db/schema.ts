import { sql } from "drizzle-orm";
import {
  check,
  date,
  pgSequence,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/**
 * A scheduling poll. The grid (dates × daily window × slot length, in `time_zone`) is fixed
 * at creation because every availability row refers to one of its slots.
 */
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Public id used in the share link. */
    slug: varchar("slug", { length: 16 }).notNull().unique(),
    /** SHA-256 of the admin token; the token itself only ever lives in the admin link. */
    adminTokenHash: text("admin_token_hash").notNull().unique(),
    title: varchar("title", { length: 120 }).notNull(),
    description: varchar("description", { length: 1000 }),
    timeZone: text("time_zone").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    dayStartMinutes: smallint("day_start_minutes").notNull(),
    dayEndMinutes: smallint("day_end_minutes").notNull(),
    slotMinutes: smallint("slot_minutes").notNull(),
    durationMinutes: smallint("duration_minutes").notNull(),
    finalStartAt: timestamp("final_start_at", { withTimezone: true }),
    finalEndAt: timestamp("final_end_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    check("events_date_range", sql`${table.endDate} >= ${table.startDate}`),
    check("events_day_window", sql`${table.dayEndMinutes} > ${table.dayStartMinutes}`),
    check(
      "events_final_pair",
      sql`(${table.finalStartAt} is null) = (${table.finalEndAt} is null)`,
    ),
  ],
);

export const participants = pgTable(
  "participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 60 }).notNull(),
    /** Case- and space-insensitive form of `name`, so "Ana" and " ana " can't both join. */
    nameKey: varchar("name_key", { length: 60 }).notNull(),
    /** SHA-256 of the random token in this participant's httpOnly cookie. */
    tokenHash: text("token_hash").notNull(),
    /** The zone the participant last viewed the grid in, shown to the organizer. */
    timeZone: text("time_zone"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("participants_event_name_key").on(table.eventId, table.nameKey),
    uniqueIndex("participants_event_token").on(table.eventId, table.tokenHash),
  ],
);

/** One row per slot a participant can make. Slots are stored as absolute instants. */
export const availability = pgTable(
  "availability",
  {
    participantId: uuid("participant_id")
      .notNull()
      .references(() => participants.id, { onDelete: "cascade" }),
    slotStart: timestamp("slot_start", { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.participantId, table.slotStart] })],
);

/** Orders live snapshots so a late, older push never overwrites a newer one on the client. */
export const snapshotVersion = pgSequence("snapshot_version");
