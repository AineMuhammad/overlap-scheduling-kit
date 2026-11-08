import { describe, expect, it } from "vitest";
import { createEventSchema, fieldErrors, nameKey, participantNameSchema, slotIndicesSchema } from "./validation";

const valid = {
  title: "  Team sync  ",
  description: "",
  timeZone: "Europe/Paris",
  startDate: "2030-05-06",
  endDate: "2030-05-10",
  dayStartMinutes: "540",
  dayEndMinutes: "1020",
  slotMinutes: "30",
  durationMinutes: "60",
};

function errorsFor(input: Record<string, unknown>) {
  const result = createEventSchema.safeParse(input);
  return result.success ? {} : fieldErrors(result.error);
}

describe("createEventSchema", () => {
  it("accepts and normalizes a valid event", () => {
    const parsed = createEventSchema.parse(valid);
    expect(parsed).toMatchObject({ title: "Team sync", description: null, dayStartMinutes: 540, slotMinutes: 30 });
  });

  it("rejects an end date before the start date", () => {
    expect(errorsFor({ ...valid, endDate: "2030-05-01" })).toHaveProperty("endDate");
  });

  it("caps the number of days", () => {
    expect(errorsFor({ ...valid, endDate: "2030-07-01" }).endDate).toMatch(/at most 31 days/);
  });

  it("requires the day to end after it starts and fit one slot", () => {
    expect(errorsFor({ ...valid, dayEndMinutes: "540" })).toHaveProperty("dayEndMinutes");
    expect(errorsFor({ ...valid, dayEndMinutes: "555", slotMinutes: "30", durationMinutes: "30" }).dayEndMinutes).toMatch(
      /shorter than one slot/,
    );
  });

  it("requires the meeting length to be whole slots that fit the window", () => {
    expect(errorsFor({ ...valid, slotMinutes: "60", durationMinutes: "90" })).toHaveProperty("durationMinutes");
    expect(errorsFor({ ...valid, dayEndMinutes: "600", durationMinutes: "120" }).durationMinutes).toMatch(/longer/);
  });

  it("rejects unknown time zones and slot lengths", () => {
    expect(errorsFor({ ...valid, timeZone: "Mars/Olympus_Mons" })).toHaveProperty("timeZone");
    expect(errorsFor({ ...valid, slotMinutes: "20", durationMinutes: "20" })).toHaveProperty("slotMinutes");
  });

  it("rejects a missing title", () => {
    expect(errorsFor({ ...valid, title: "   " }).title).toMatch(/title/);
  });
});

describe("participant names", () => {
  it("collapses whitespace and compares case-insensitively", () => {
    expect(participantNameSchema.parse("  Ana   María ")).toBe("Ana María");
    expect(nameKey(" ANA  maría")).toBe(nameKey("ana maría"));
    expect(participantNameSchema.safeParse(" ").success).toBe(false);
  });
});

describe("slotIndicesSchema", () => {
  it("dedupes and sorts valid indices", () => {
    expect(slotIndicesSchema(10).parse([3, 1, 3, 0])).toEqual([0, 1, 3]);
  });

  it("rejects indices outside the grid", () => {
    expect(slotIndicesSchema(10).safeParse([10]).success).toBe(false);
    expect(slotIndicesSchema(10).safeParse([-1]).success).toBe(false);
    expect(slotIndicesSchema(10).safeParse([1.5]).success).toBe(false);
  });
});
