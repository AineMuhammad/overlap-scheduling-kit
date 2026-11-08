import postgres from "postgres";
import { runMigrations } from "../src/db/migrate";
import { testDatabaseUrl } from "../tests/test-database";

/** A fresh, migrated test database before any spec runs. */
export default async function globalSetup(): Promise<void> {
  const url = testDatabaseUrl();
  await runMigrations(url);
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await sql`truncate table availability, participants, events restart identity cascade`;
  } finally {
    await sql.end();
  }
}
