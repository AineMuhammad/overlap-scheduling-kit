import "server-only";
import { realtime } from "@/config";
import type { EventSnapshot } from "@/lib/snapshot-types";
import { liveHub } from "./live-hub";

const encoder = new TextEncoder();

export function formatSseMessage(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/**
 * A Server-Sent Events response that streams snapshots for one event.
 * Sends a heartbeat so proxies keep the connection open, and ends the stream before the
 * platform's function timeout; the browser's EventSource reconnects on its own.
 */
export function snapshotStreamResponse(eventId: string, signal: AbortSignal): Response {
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const timers: ReturnType<typeof setTimeout>[] = [];
      let unsubscribe = () => {};

      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };

      cleanup = () => {
        if (closed) return;
        closed = true;
        timers.forEach(clearTimeout);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed by the runtime.
        }
      };

      signal.addEventListener("abort", () => cleanup(), { once: true });
      send(`retry: ${realtime.clientRetryMs}\n\n`);

      try {
        unsubscribe = await liveHub().subscribe(eventId, (snapshot: EventSnapshot | null) => {
          if (snapshot) {
            send(formatSseMessage("snapshot", snapshot));
          } else {
            send(formatSseMessage("gone", {}));
            cleanup();
          }
        });
      } catch (error) {
        console.error("[live] failed to subscribe", error);
        cleanup();
        return;
      }
      if (closed) unsubscribe();

      timers.push(setInterval(() => send(": heartbeat\n\n"), realtime.heartbeatMs));
      timers.push(setTimeout(() => cleanup(), realtime.streamLifetimeMs));
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // Disables response buffering in nginx and similar proxies.
      "X-Accel-Buffering": "no",
    },
  });
}
