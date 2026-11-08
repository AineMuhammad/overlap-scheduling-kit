import { z } from "zod";
import { limits } from "@/config";
import { daysInRange } from "./slots";
import { isValidTimeZone } from "./time-zones";

const isoDate = z.iso.date({ error: "Pick a date" });

export const timeZoneSchema = z
  .string({ error: "Pick a time zone" })
  .trim()
  .refine(isValidTimeZone, { error: "Pick a valid time zone" });

const minutesOfDay = z.coerce.number().int().min(0).max(1440);

/** Fields of the "create event" form, validated together. */
export const createEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Give your event a title")
      .max(limits.titleMax, `Keep the title under ${limits.titleMax} characters`),
    description: z
      .string()
      .trim()
      .max(limits.descriptionMax, `Keep the description under ${limits.descriptionMax} characters`)
      .optional()
      .transform((value) => value || null),
    timeZone: timeZoneSchema,
    startDate: isoDate,
    endDate: isoDate,
    dayStartMinutes: minutesOfDay.refine((m) => m % 15 === 0 && m < 1440, "Pick a start time"),
    dayEndMinutes: minutesOfDay.refine((m) => m % 15 === 0 && m > 0, "Pick an end time"),
    slotMinutes: z.coerce
      .number()
      .refine((m) => (limits.slotOptions as readonly number[]).includes(m), "Pick a slot length"),
    durationMinutes: z.coerce.number().int().positive().max(limits.maxDurationMinutes),
  })
  .superRefine((value, ctx) => {
    if (value.endDate < value.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "The last day can't be before the first" });
    } else if (daysInRange(value.startDate, value.endDate) > limits.maxDays) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: `Pick at most ${limits.maxDays} days` });
    }

    const window = value.dayEndMinutes - value.dayStartMinutes;
    if (window <= 0) {
      ctx.addIssue({ code: "custom", path: ["dayEndMinutes"], message: "The day must end after it starts" });
    } else if (window < value.slotMinutes) {
      ctx.addIssue({ code: "custom", path: ["dayEndMinutes"], message: "The daily window is shorter than one slot" });
    }

    if (value.durationMinutes % value.slotMinutes !== 0) {
      ctx.addIssue({
        code: "custom",
        path: ["durationMinutes"],
        message: "The meeting length must be a whole number of slots",
      });
    } else if (window > 0 && value.durationMinutes > window) {
      ctx.addIssue({ code: "custom", path: ["durationMinutes"], message: "The meeting is longer than the daily window" });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;

/** Details the organizer can change after creation. The grid itself is fixed. */
export const updateEventSchema = z.object({
  title: createEventSchema.shape.title,
  description: createEventSchema.shape.description,
  durationMinutes: createEventSchema.shape.durationMinutes,
});

export const participantNameSchema = z
  .string()
  .trim()
  .min(1, "Enter your name")
  .max(limits.nameMax, `Keep your name under ${limits.nameMax} characters`)
  .transform((name) => name.replace(/\s+/g, " "));

/** Lowercased, accent-preserving key that stops near-duplicate names. */
export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
}

export const slugSchema = z.string().regex(/^[a-z0-9]{6,16}$/);
export const adminTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const uuidSchema = z.uuid();

/** Slot indices from the client: unique, in range, bounded in count. */
export function slotIndicesSchema(slotCount: number) {
  return z
    .array(z.number().int().min(0).max(slotCount - 1))
    .max(slotCount)
    .transform((slots) => [...new Set(slots)].sort((a, b) => a - b));
}

/** Turns zod issues into `{ field: firstMessage }` for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    fields[key] ??= issue.message;
  }
  return fields;
}
