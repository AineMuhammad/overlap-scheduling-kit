import { createHash, randomBytes } from "node:crypto";
import postgres from "postgres";
import { testDatabaseUrl } from "../../tests/test-database";

/**
 * Inserts an event directly, for fixed historical dates (e.g. a DST change) that the
 * create form rightly refuses. Returns its share and admin paths.
 */
export async function insertEvent(values: {
  title: string;
  timeZone: string;
  startDate: string;
  endDate: string;
  dayStartMinutes: number;
  dayEndMinutes: number;
  slotMinutes: number;
  durationMinutes: number;
}) {
  const slug = `e2e${randomBytes(4).toString("hex")}`;
  const adminToken = randomBytes(32).toString("base64url");
  const sql = postgres(testDatabaseUrl(), { max: 1, onnotice: () => {} });
  try {
    await sql`
      insert into events (slug, admin_token_hash, title, time_zone, start_date, end_date,
        day_start_minutes, day_end_minutes, slot_minutes, duration_minutes)
      values (${slug}, ${createHash("sha256").update(adminToken).digest("hex")}, ${values.title}, ${values.timeZone},
        ${values.startDate}, ${values.endDate}, ${values.dayStartMinutes}, ${values.dayEndMinutes},
        ${values.slotMinutes}, ${values.durationMinutes})
    `;
  } finally {
    await sql.end();
  }
  return { sharePath: `/e/${slug}`, adminPath: `/manage/${adminToken}` };
}
