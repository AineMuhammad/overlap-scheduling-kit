"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SaveStatus = "idle" | "pending" | "saving" | "saved" | "error";

/**
 * Debounced, ordered saving of the latest value. Only one save runs at a time; changes made
 * meanwhile are sent afterwards as a single follow-up, so the server always ends up with the
 * newest value. Warns before leaving the page with unsaved changes.
 */
export function useAutosave<T>(save: (value: T) => Promise<boolean>, delayMs = 450) {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const latest = useRef<{ value: T } | null>(null);
  const inFlight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef(save);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const flush = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    while (latest.current) {
      const { value } = latest.current;
      latest.current = null;
      setStatus("saving");
      const ok = await saveRef.current(value).catch(() => false);
      if (!ok) {
        // Keep the failed value unless something newer replaced it, so "Retry" resends it.
        latest.current ??= { value };
        inFlight.current = false;
        setStatus("error");
        return;
      }
    }
    inFlight.current = false;
    setStatus("saved");
  }, []);

  const schedule = useCallback(
    (value: T) => {
      latest.current = { value };
      setStatus("pending");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), delayMs);
    },
    [delayMs, flush],
  );

  const retry = useCallback(() => void flush(), [flush]);

  useEffect(() => {
    if (status !== "pending" && status !== "saving" && status !== "error") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return { status, schedule, retry };
}
