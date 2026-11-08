import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb } from "@/db";
import { AppError } from "@/lib/errors";
import { baseEventInput, createTestEvent, resetDatabase } from "../../tests/helpers/factories";
import {
  clearFinalTime,
  createEvent,
  deleteEvent,
  eventSlots,
  finalizeEvent,
  findEventByAdminToken,
  findEventBySlug,
  updateEventDetails,
} from "./events";

beforeEach(resetDatabase);
afterAll(closeDb);

describe("createEvent", () => {
  it("stores the event with a share slug and only a hash of the admin token", async () => {
    const { event, adminToken } = await createTestEvent();
    expect(event.slug).toMatch(/^[a-z0-9]{10}$/);
    expect(adminToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(event.adminTokenHash).not.toContain(adminToken);
    expect((await findEventByAdminToken(adminToken))?.id).toBe(event.id);
    expect((await findEventBySlug(event.slug))?.id).toBe(event.id);
  });

  it("rejects date ranges that are already over in the organizer's zone", async () => {
    // 1 Mar 2030 03:00 UTC is still 28 Feb in New York.
    const now = Date.UTC(2030, 2, 1, 3);
    await expect(
      createEvent({ ...baseEventInput, startDate: "2030-02-27", endDate: "2030-02-28" }, { now }),
    ).resolves.toBeDefined();
    await expect(
      createEvent({ ...baseEventInput, startDate: "2030-02-26", endDate: "2030-02-27" }, { now }),
    ).rejects.toMatchObject({ code: "VALIDATION", fields: { endDate: expect.any(String) } });
  });

  it("rejects a grid with no slots at all", async () => {
    // 02:00–03:00 on the US spring-forward day doesn't exist: both ends resolve to 03:00 EDT.
    await expect(
      createEvent(
        { ...baseEventInput, startDate: "2026-03-08", endDate: "2026-03-08", dayStartMinutes: 120, dayEndMinutes: 180, slotMinutes: 60, durationMinutes: 60 },
        { now: Date.UTC(2026, 0, 1) },
      ),
    ).rejects.toBeInstanceOf(AppError);
  });
});

describe("final time", () => {
  it("locks in a contiguous window of the meeting length", async () => {
    const { event } = await createTestEvent();
    const slots = eventSlots(event);
    const updated = await finalizeEvent(event, 1);
    expect(updated.finalStartAt?.getTime()).toBe(slots[1]);
    expect(updated.finalEndAt?.getTime()).toBe(slots[1] + 60 * 60_000);

    await clearFinalTime(event);
    expect((await findEventBySlug(event.slug))?.finalStartAt).toBeNull();
  });

  it("refuses a start that leaves no room for the whole meeting", async () => {
    const { event } = await createTestEvent(); // 9–12, so 11:30 is the last slot of the day
    await expect(finalizeEvent(event, 5)).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(finalizeEvent(event, 999)).rejects.toMatchObject({ code: "VALIDATION" });
  });
});

describe("updateEventDetails", () => {
  it("updates details but rejects a meeting length that doesn't fit the grid", async () => {
    const { event } = await createTestEvent();
    const updated = await updateEventDetails(event, { title: "Renamed", description: "Now with agenda", durationMinutes: 90 });
    expect(updated).toMatchObject({ title: "Renamed", description: "Now with agenda", durationMinutes: 90 });
    await expect(updateEventDetails(event, { title: "x", description: null, durationMinutes: 45 })).rejects.toMatchObject({
      code: "VALIDATION",
    });
    await expect(updateEventDetails(event, { title: "x", description: null, durationMinutes: 240 })).rejects.toMatchObject({
      code: "VALIDATION",
    });
  });
});

describe("deleteEvent", () => {
  it("removes the event", async () => {
    const { event, adminToken } = await createTestEvent();
    await deleteEvent(event);
    expect(await findEventByAdminToken(adminToken)).toBeNull();
  });
});
