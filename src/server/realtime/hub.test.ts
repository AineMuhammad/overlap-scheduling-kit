import { afterEach, describe, expect, it, vi } from "vitest";
import type { EventSnapshot } from "@/lib/snapshot-types";
import { LiveHub } from "./hub";

function fakeSnapshot(version: number): EventSnapshot {
  return {
    version,
    event: {
      slug: "abc123",
      title: "Test",
      description: null,
      timeZone: "UTC",
      startDate: "2030-01-01",
      endDate: "2030-01-01",
      dayStartMinutes: 540,
      dayEndMinutes: 600,
      slotMinutes: 30,
      durationMinutes: 30,
      final: null,
    },
    participants: [],
  };
}

function setup() {
  let version = 0;
  const build = vi.fn<(eventId: string) => Promise<EventSnapshot | null>>(async () => fakeSnapshot(++version));
  let reconnect = () => {};
  const listen = vi.fn(async (_onChange: (eventId: string) => void, onReconnect: () => void) => {
    reconnect = onReconnect;
  });
  const hub = new LiveHub({ build, listen, debounceMs: 50 });
  return { hub, build, listen, reconnect: () => reconnect() };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("LiveHub", () => {
  it("sends the current snapshot on subscribe and listens only once", async () => {
    const { hub, build, listen } = setup();
    const first = vi.fn();
    await hub.subscribe("e1", first);
    await hub.subscribe("e1", vi.fn());
    expect(listen).toHaveBeenCalledTimes(1);
    expect(build).toHaveBeenCalledTimes(2);
    expect(first).toHaveBeenCalledWith(expect.objectContaining({ version: 1 }));
  });

  it("coalesces a burst of notifications into one build", async () => {
    vi.useFakeTimers();
    const { hub, build } = setup();
    const a = vi.fn();
    const b = vi.fn();
    await hub.subscribe("e1", a);
    await hub.subscribe("e1", b);
    build.mockClear();

    for (let i = 0; i < 200; i++) hub.notify("e1");
    await vi.advanceTimersByTimeAsync(60);

    expect(build).toHaveBeenCalledTimes(1);
    expect(a).toHaveBeenLastCalledWith(expect.objectContaining({ version: 3 }));
    expect(b).toHaveBeenLastCalledWith(expect.objectContaining({ version: 3 }));
  });

  it("ignores events nobody on this instance is watching, and stops after the last viewer leaves", async () => {
    vi.useFakeTimers();
    const { hub, build } = setup();
    hub.notify("nobody");
    const unsubscribe = await hub.subscribe("e1", vi.fn());
    unsubscribe();
    build.mockClear();
    hub.notify("e1");
    await vi.advanceTimersByTimeAsync(100);
    expect(build).not.toHaveBeenCalled();
  });

  it("publishes again if changes arrive while a snapshot is being built", async () => {
    vi.useFakeTimers();
    const { hub, build } = setup();
    const listener = vi.fn();
    await hub.subscribe("e1", listener);

    let release = () => {};
    build.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve(fakeSnapshot(100));
        }),
    );

    hub.notify("e1");
    await vi.advanceTimersByTimeAsync(60); // first publish starts and blocks
    hub.notify("e1");
    await vi.advanceTimersByTimeAsync(60); // arrives mid-publish
    release();
    await vi.advanceTimersByTimeAsync(60); // follow-up publish

    expect(build).toHaveBeenCalledTimes(3);
    expect(listener.mock.calls.map(([s]) => (s as EventSnapshot).version).at(-2)).toBe(100);
  });

  it("refreshes every watched event after the listener reconnects", async () => {
    vi.useFakeTimers();
    const { hub, build, reconnect } = setup();
    await hub.subscribe("e1", vi.fn());
    await hub.subscribe("e2", vi.fn());
    build.mockClear();
    reconnect();
    await vi.advanceTimersByTimeAsync(60);
    expect(build.mock.calls.map(([eventId]) => eventId).sort()).toEqual(["e1", "e2"]);
  });

  it("forwards a deleted event as null", async () => {
    const { hub, build } = setup();
    build.mockResolvedValueOnce(null);
    const listener = vi.fn();
    await hub.subscribe("gone", listener);
    expect(listener).toHaveBeenCalledWith(null);
  });
});
