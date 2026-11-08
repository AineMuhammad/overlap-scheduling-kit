"use client";

import { useCallback, useEffect, useState } from "react";
import { realtime } from "@/config";
import type { EventSnapshot } from "@/lib/snapshot-types";

export type LiveStatus = "connecting" | "live" | "reconnecting";

/**
 * Keeps an event snapshot up to date over Server-Sent Events. Snapshots carry a version,
 * so a late older push (or an action's own result racing the stream) never wins.
 */
export function useLiveEvent(slug: string, initial: EventSnapshot) {
  const [snapshot, setSnapshot] = useState(initial);
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [gone, setGone] = useState(false);

  const accept = useCallback((next: EventSnapshot) => {
    setSnapshot((current) => (next.version > current.version ? next : current));
  }, []);

  useEffect(() => {
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      source = new EventSource(`/api/events/${slug}/stream`);
      source.addEventListener("open", () => setStatus("live"));
      source.addEventListener("snapshot", (message) => {
        setStatus("live");
        accept(JSON.parse((message as MessageEvent<string>).data) as EventSnapshot);
      });
      source.addEventListener("gone", () => {
        setGone(true);
        source?.close();
      });
      source.addEventListener("error", () => {
        setStatus("reconnecting");
        // EventSource retries by itself unless the server answered with an error status.
        if (source?.readyState === EventSource.CLOSED) retryTimer = setTimeout(connect, realtime.clientRetryMs * 2);
      });
    };

    connect();
    return () => {
      clearTimeout(retryTimer);
      source?.close();
    };
  }, [slug, accept]);

  return { snapshot, status, gone, accept };
}
