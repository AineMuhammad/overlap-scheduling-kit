"use client";

import { useCallback, useSyncExternalStore } from "react";
import { readStorage, subscribeStorage, writeStorage } from "@/lib/browser-storage";
import { isValidTimeZone } from "@/lib/time-zones";

const STORAGE_KEY = "overlap:time-zone";

export function detectTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function currentZone(): string {
  const saved = readStorage(STORAGE_KEY);
  return saved && isValidTimeZone(saved) ? saved : detectTimeZone();
}

/**
 * The zone this viewer sees times in: the browser's own, unless they picked another.
 * `null` during server rendering, because the server can't know it.
 */
export function useViewerTimeZone() {
  const timeZone = useSyncExternalStore(subscribeStorage, currentZone, () => null);
  const setTimeZone = useCallback((zone: string) => {
    writeStorage(STORAGE_KEY, zone === detectTimeZone() ? null : zone);
  }, []);
  return { timeZone, setTimeZone, detected: timeZone ? detectTimeZone() : null };
}
