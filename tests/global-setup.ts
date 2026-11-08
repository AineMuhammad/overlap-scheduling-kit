import { runMigrations } from "../src/db/migrate";
import { testDatabaseUrl } from "./test-database";

export default async function globalSetup(): Promise<void> {
  await runMigrations(testDatabaseUrl());
}
