"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Temporal } from "temporal-polyfill";
import { createEventAction } from "@/actions/organizer";
import { limits } from "@/config";
import { detectTimeZone } from "@/hooks/use-viewer-time-zone";
import { useIsClient } from "@/hooks/use-is-client";
import { cn } from "@/lib/cn";
import { formatClock, formatDuration } from "@/lib/format";
import { dayTimeOptions, durationOptions } from "@/lib/form-options";
import { rememberRecentEvent } from "@/lib/recent-events";
import { TimeZoneSelect } from "../event/time-zone-picker";
import { ArrowRightIcon } from "../icons";
import { Button } from "../ui/button";
import { Alert, Skeleton } from "../ui/feedback";
import { describedBy, Field, Input, Select, Textarea } from "../ui/field";

type FormValues = {
  title: string;
  description: string;
  timeZone: string;
  startDate: string;
  endDate: string;
  dayStartMinutes: number;
  dayEndMinutes: number;
  slotMinutes: number;
  durationMinutes: number;
};

function defaults(): FormValues {
  const timeZone = detectTimeZone();
  const today = Temporal.Now.plainDateISO(timeZone);
  return {
    title: "",
    description: "",
    timeZone,
    startDate: today.toString(),
    endDate: today.add({ days: 4 }).toString(),
    dayStartMinutes: 9 * 60,
    dayEndMinutes: 17 * 60,
    slotMinutes: 30,
    durationMinutes: 60,
  };
}

/** Quick date ranges relative to today in the chosen zone. */
function presets(timeZone: string) {
  const today = Temporal.Now.plainDateISO(timeZone);
  const nextMonday = today.add({ days: ((8 - today.dayOfWeek) % 7) || 7 });
  return [
    { label: "Next 5 days", start: today, end: today.add({ days: 4 }) },
    { label: "Next week (Mon–Fri)", start: nextMonday, end: nextMonday.add({ days: 4 }) },
    { label: "Next 2 weeks", start: today, end: today.add({ days: 13 }) },
  ].map((preset) => ({ label: preset.label, start: preset.start.toString(), end: preset.end.toString() }));
}

export function CreateEventForm() {
  // Defaults depend on the browser's zone and date, so render the form on the client only.
  return useIsClient() ? <CreateEventFormInner /> : <FormSkeleton />;
}

function CreateEventFormInner() {
  const router = useRouter();
  const [values, setValues] = useState(defaults);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [showDescription, setShowDescription] = useState(false);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((current) => {
      const next = { ...current, [key]: value };
      // Keep the meeting length valid when the slot length or window changes.
      const allowed = durationOptions(next.slotMinutes, Math.max(next.dayEndMinutes - next.dayStartMinutes, next.slotMinutes));
      if (!allowed.includes(next.durationMinutes)) {
        next.durationMinutes = allowed.reduce((best, m) => (Math.abs(m - 60) < Math.abs(best - 60) ? m : best), allowed[0]);
      }
      if (key === "startDate" && next.endDate < next.startDate) next.endDate = next.startDate;
      return next;
    });
    setFields((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    startTransition(async () => {
      const result = await createEventAction(values);
      if (!result.ok) {
        setFields(result.fields ?? {});
        setError(result.error);
        return;
      }
      rememberRecentEvent({ ...result.data, createdAt: Date.now() });
      router.push(`${result.data.adminPath}?created=1`);
    });
  }

  const durations = durationOptions(values.slotMinutes, Math.max(values.dayEndMinutes - values.dayStartMinutes, values.slotMinutes));
  const fieldError = (name: keyof FormValues) => fields[name];

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5" aria-label="Create an event">
      <Field id="title" label="What are you scheduling?" error={fieldError("title")}>
        <Input
          id="title"
          name="title"
          required
          maxLength={limits.titleMax}
          placeholder="e.g. Quarterly planning offsite"
          value={values.title}
          onChange={(e) => set("title", e.target.value)}
          {...describedBy("title", fieldError("title"))}
        />
      </Field>

      {showDescription ? (
        <Field id="description" label="Note for participants" optional error={fieldError("description")}>
          <Textarea
            id="description"
            name="description"
            maxLength={limits.descriptionMax}
            placeholder="Agenda, location or anything people should know."
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
            {...describedBy("description", fieldError("description"))}
          />
        </Field>
      ) : (
        <button
          type="button"
          onClick={() => setShowDescription(true)}
          className="-mt-2 w-fit cursor-pointer text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          + Add a note for participants
        </button>
      )}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 text-sm font-medium">Which days?</legend>
        <div className="grid grid-cols-2 gap-3">
          <Field id="startDate" label={<span className="text-muted">From</span>} error={fieldError("startDate")}>
            <Input
              id="startDate"
              type="date"
              required
              value={values.startDate}
              onChange={(e) => set("startDate", e.target.value)}
              {...describedBy("startDate", fieldError("startDate"))}
            />
          </Field>
          <Field id="endDate" label={<span className="text-muted">To</span>} error={fieldError("endDate")}>
            <Input
              id="endDate"
              type="date"
              required
              min={values.startDate}
              value={values.endDate}
              onChange={(e) => set("endDate", e.target.value)}
              {...describedBy("endDate", fieldError("endDate"))}
            />
          </Field>
        </div>
        <div className="flex flex-wrap gap-2">
          {presets(values.timeZone).map((preset) => {
            const active = preset.start === values.startDate && preset.end === values.endDate;
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={active}
                onClick={() => setValues((v) => ({ ...v, startDate: preset.start, endDate: preset.end }))}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition",
                  active ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-muted hover:border-border-strong hover:text-foreground",
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 text-sm font-medium">Which hours each day?</legend>
        <div className="grid grid-cols-2 gap-3">
          <Field id="dayStartMinutes" label={<span className="text-muted">Earliest</span>} error={fieldError("dayStartMinutes")}>
            <Select
              id="dayStartMinutes"
              value={values.dayStartMinutes}
              onChange={(e) => set("dayStartMinutes", Number(e.target.value))}
              {...describedBy("dayStartMinutes", fieldError("dayStartMinutes"))}
            >
              {dayTimeOptions.slice(0, -1).map((minutes) => (
                <option key={minutes} value={minutes}>
                  {formatClock(minutes)}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="dayEndMinutes" label={<span className="text-muted">Latest</span>} error={fieldError("dayEndMinutes")}>
            <Select
              id="dayEndMinutes"
              value={values.dayEndMinutes}
              onChange={(e) => set("dayEndMinutes", Number(e.target.value))}
              {...describedBy("dayEndMinutes", fieldError("dayEndMinutes"))}
            >
              {dayTimeOptions.slice(1).map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes === 1440 ? "Midnight" : formatClock(minutes)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Slot length</legend>
          <div className="grid grid-cols-3 rounded-xl border border-border-strong bg-surface-muted p-1">
            {limits.slotOptions.map((minutes) => (
              <label
                key={minutes}
                className={cn(
                  "cursor-pointer rounded-lg py-2 text-center text-sm font-medium transition has-focus-visible:outline-2 has-focus-visible:outline-primary",
                  values.slotMinutes === minutes ? "bg-surface text-foreground shadow-sm" : "text-muted hover:text-foreground",
                )}
              >
                <input
                  type="radio"
                  name="slotMinutes"
                  value={minutes}
                  checked={values.slotMinutes === minutes}
                  onChange={() => set("slotMinutes", minutes)}
                  className="sr-only"
                />
                {minutes} min
              </label>
            ))}
          </div>
          {fieldError("slotMinutes") && <p className="text-sm text-danger">{fieldError("slotMinutes")}</p>}
        </fieldset>
        <Field id="durationMinutes" label="Meeting length" error={fieldError("durationMinutes")}>
          <Select
            id="durationMinutes"
            value={values.durationMinutes}
            onChange={(e) => set("durationMinutes", Number(e.target.value))}
            {...describedBy("durationMinutes", fieldError("durationMinutes"))}
          >
            {durations.map((minutes) => (
              <option key={minutes} value={minutes}>
                {formatDuration(minutes)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field
        id="timeZone"
        label="Your time zone"
        hint="Dates and hours above are in this zone. Everyone else sees them converted to their own."
        error={fieldError("timeZone")}
      >
        <TimeZoneSelect
          id="timeZone"
          value={values.timeZone}
          onChange={(zone) => set("timeZone", zone)}
          {...describedBy("timeZone", fieldError("timeZone"), true)}
        />
      </Field>

      {error && <Alert tone="error" title={error} />}

      <Button type="submit" size="lg" pending={pending} className="mt-1">
        Create event <ArrowRightIcon />
      </Button>
    </form>
  );
}

function FormSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true">
      <span className="sr-only">Loading form…</span>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-11 rounded-xl" />
        </div>
      ))}
      <Skeleton className="h-12 rounded-xl" />
    </div>
  );
}
