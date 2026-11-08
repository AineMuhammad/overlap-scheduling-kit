import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pgClient?: postgres.Sql };

// postgres.js connects lazily, so creating the client here never touches the
// network at build time. Reusing it across hot reloads avoids leaking pools.
const client =
  globalForDb.pgClient ??
  postgres(process.env.DATABASE_URL ?? "", {
    max: Number(process.env.DATABASE_POOL_MAX) || 10,
    onnotice: () => {},
  });

if (process.env.NODE_ENV !== "production") globalForDb.pgClient = client;

export const db = drizzle(client, { schema });

export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** Anything that can run queries: the root db or an open transaction. */
export type Queryable = Db | Tx;

/** Closes the pool. Used by scripts and tests so the process can exit. */
export async function closeDb(): Promise<void> {
  await client.end({ timeout: 5 });
}
