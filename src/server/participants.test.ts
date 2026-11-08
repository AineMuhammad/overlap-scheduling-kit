import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb } from "@/db";
import { createTestEvent, joinMany, resetDatabase } from "../../tests/helpers/factories";
import { eventSlots } from "./events";
import { findParticipantByToken, joinEvent, removeParticipant, saveAvailability } from "./participants";
import { buildSnapshot } from "./snapshot";

beforeEach(resetDatabase);
afterAll(closeDb);

describe("joinEvent", () => {
  it("creates a participant that can be found by its cookie token", async () => {
    const { event } = await createTestEvent();
    const { participant, token } = await joinEvent(event, "Ana", "Europe/Lisbon");
    expect((await findParticipantByToken(event.id, token))?.id).toBe(participant.id);
    expect(await findParticipantByToken(event.id, "wrong")).toBeNull();
  });

  it("rejects a name already used in the event, ignoring case and spacing", async () => {
    const { event } = await createTestEvent();
    await joinEvent(event, "Ana Lima", null);
    await expect(joinEvent(event, "  ana   lima ", null)).rejects.toMatchObject({ code: "NAME_TAKEN" });

    const { event: other } = await createTestEvent();
    await expect(joinEvent(other, "Ana Lima", null)).resolves.toBeDefined();
  });
});

describe("saveAvailability", () => {
  it("replaces the participant's whole answer and shows up in the snapshot", async () => {
    const { event } = await createTestEvent();
    const [ana, ben] = await joinMany(event, ["Ana", "Ben"]);

    await saveAvailability(event, ana.id, [0, 1, 2], "Asia/Tokyo");
    await saveAvailability(event, ana.id, [2, 3], null);
    await saveAvailability(event, ben.id, [3], null);

    const snapshot = await buildSnapshot(event.id);
    expect(snapshot?.participants).toEqual([
      { id: ana.id, name: "Ana", timeZone: "Asia/Tokyo", slots: [2, 3] },
      { id: ben.id, name: "Ben", timeZone: "Europe/London", slots: [3] },
    ]);
  });

  it("can clear every slot", async () => {
    const { event } = await createTestEvent();
    const [ana] = await joinMany(event, ["Ana"]);
    await saveAvailability(event, ana.id, [0, 1], null);
    await saveAvailability(event, ana.id, [], null);
    expect((await buildSnapshot(event.id))?.participants[0].slots).toEqual([]);
  });

  it("rejects slots outside the grid", async () => {
    const { event } = await createTestEvent();
    const [ana] = await joinMany(event, ["Ana"]);
    await expect(saveAvailability(event, ana.id, [eventSlots(event).length], null)).rejects.toMatchObject({
      code: "VALIDATION",
    });
  });

  it("refuses to save for a participant from another event or one who was removed", async () => {
    const { event } = await createTestEvent();
    const { event: other } = await createTestEvent();
    const [ana] = await joinMany(event, ["Ana"]);
    await expect(saveAvailability(other, ana.id, [0], null)).rejects.toMatchObject({ code: "NOT_JOINED" });

    await removeParticipant(event, ana.id);
    await expect(saveAvailability(event, ana.id, [0], null)).rejects.toMatchObject({ code: "NOT_JOINED" });
    expect((await buildSnapshot(event.id))?.participants).toEqual([]);
  });

  it("serializes concurrent saves from two tabs so the result is one complete answer", async () => {
    const { event } = await createTestEvent();
    const [ana] = await joinMany(event, ["Ana"]);
    await Promise.all([
      saveAvailability(event, ana.id, [0, 1, 2], null),
      saveAvailability(event, ana.id, [3, 4, 5], null),
    ]);
    const { slots } = (await buildSnapshot(event.id))!.participants[0];
    expect([[0, 1, 2], [3, 4, 5]]).toContainEqual(slots);
  });
});

describe("buildSnapshot", () => {
  it("returns null for a deleted event and increasing versions otherwise", async () => {
    const { event } = await createTestEvent();
    const first = await buildSnapshot(event.id);
    const second = await buildSnapshot(event.id);
    expect(second!.version).toBeGreaterThan(first!.version);
    expect(first!.event).toMatchObject({ slug: event.slug, final: null, slotMinutes: 30 });
    expect(await buildSnapshot("00000000-0000-0000-0000-000000000000")).toBeNull();
  });
});
