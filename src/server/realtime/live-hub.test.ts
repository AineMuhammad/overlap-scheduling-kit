import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb } from "@/db";
import type { EventSnapshot } from "@/lib/snapshot-types";
import { createTestEvent, joinMany, resetDatabase } from "../../../tests/helpers/factories";
import { deleteEvent } from "../events";
import { saveAvailability } from "../participants";
import { liveHub } from "./live-hub";
import { formatSseMessage } from "./sse";

beforeEach(resetDatabase);
afterAll(closeDb);

function waitFor<T>(predicate: () => T | undefined, timeoutMs = 5_000): Promise<T> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const tick = () => {
      const value = predicate();
      if (value !== undefined) return resolve(value);
      if (Date.now() - started > timeoutMs) return reject(new Error("Timed out waiting for snapshot"));
      setTimeout(tick, 25);
    };
    tick();
  });
}

describe("live hub over Postgres LISTEN/NOTIFY", () => {
  it("pushes fresh availability to subscribers after saves commit, coalescing bursts", async () => {
    const { event } = await createTestEvent();
    const people = await joinMany(event, ["Ana", "Ben", "Cleo", "Dev", "Eli"]);

    const received: (EventSnapshot | null)[] = [];
    const unsubscribe = await liveHub().subscribe(event.id, (snapshot) => received.push(snapshot));
    expect(received[0]?.participants).toHaveLength(5);

    await Promise.all(people.map((person, i) => saveAvailability(event, person.id, [0, i + 1], null)));

    const final = await waitFor(() =>
      received.find((s) => s && s.participants.every((p) => p.slots.length === 2)),
    );
    unsubscribe();
    expect(final!.version).toBeGreaterThan(received[0]!.version);
    expect(received.length).toBeLessThan(6);
  });

  it("tells subscribers when the event is deleted", async () => {
    const { event } = await createTestEvent();
    const received: (EventSnapshot | null)[] = [];
    const unsubscribe = await liveHub().subscribe(event.id, (snapshot) => received.push(snapshot));
    await deleteEvent(event);
    await waitFor(() => (received.includes(null) ? true : undefined));
    unsubscribe();
  });

  it("formats SSE messages", () => {
    expect(formatSseMessage("snapshot", { a: 1 })).toBe('event: snapshot\ndata: {"a":1}\n\n');
  });
});
