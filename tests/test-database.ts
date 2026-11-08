/**
 * Test database selection, shared by Vitest and Playwright.
 *
 * Defaults to the `overlap_test` database from docker compose. Refuses anything that
 * doesn't look like a disposable local/CI database, because tests truncate every table.
 */
export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL || "postgres://postgres:postgres@localhost:5435/overlap_test";
  assertSafeTestDatabase(url);
  return url;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "postgres", "db"]);

export function assertSafeTestDatabase(url: string): void {
  const parsed = new URL(url);
  const database = parsed.pathname.replace(/^\//, "");
  if (!LOCAL_HOSTS.has(parsed.hostname) || !/test/i.test(database)) {
    throw new Error(
      `Refusing to run tests against "${parsed.hostname}/${database}". ` +
        `TEST_DATABASE_URL must point at a local database whose name contains "test".`,
    );
  }
}
