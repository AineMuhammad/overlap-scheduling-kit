import "server-only";
import postgres from "postgres";
import { realtime } from "@/config";
import { serverEnv } from "@/lib/env";
import { buildSnapshot } from "../snapshot";
import { LiveHub } from "./hub";
import { EVENT_CHANGED_CHANNEL } from "./notify";

function createLiveHub(): LiveHub {
  return new LiveHub({
    debounceMs: realtime.debounceMs,
    build: buildSnapshot,
    onError: (error) => console.error("[live] failed to publish snapshot", error),
    async listen(onChange, onReconnect) {
      const env = serverEnv();
      // LISTEN needs a direct connection; transaction-mode poolers (Neon, PgBouncer) drop it.
      const listener = postgres(env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL, { max: 1, onnotice: () => {} });
      let connectedOnce = false;
      await listener.listen(EVENT_CHANGED_CHANNEL, onChange, () => {
        if (connectedOnce) onReconnect();
        connectedOnce = true;
      });
    },
  });
}

const globalForHub = globalThis as unknown as { liveHub?: LiveHub };

/** The process-wide hub, reused across hot reloads in development. */
export function liveHub(): LiveHub {
  globalForHub.liveHub ??= createLiveHub();
  return globalForHub.liveHub;
}
