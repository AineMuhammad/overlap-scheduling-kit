"use client";

import { useState, useTransition, type FormEvent } from "react";
import { updateEventAction } from "@/actions/organizer";
import { formatDuration } from "@/lib/format";
import type { EventSnapshot, PublicEvent } from "@/lib/snapshot-types";
import { durationOptions } from "@/lib/form-options";
import { PencilIcon } from "../icons";
import { Button } from "../ui/button";
import { Alert, Card } from "../ui/feedback";
import { describedBy, Field, Input, Select, Textarea } from "../ui/field";

/** Title, description and meeting length. The dates and hours stay fixed once people respond. */
export function EditDetailsForm({ adminToken, event, onSaved }: { adminToken: string; event: PublicEvent; onSaved: (snapshot: EventSnapshot) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(event.title);
  const [description, setDescription] = useState(event.description ?? "");
  const [durationMinutes, setDuration] = useState(event.durationMinutes);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function edit() {
    setTitle(event.title);
    setDescription(event.description ?? "");
    setDuration(event.durationMinutes);
    setFields({});
    setError(undefined);
    setOpen(true);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await updateEventAction(adminToken, { title, description, durationMinutes });
      if (!result.ok) {
        setFields(result.fields ?? {});
        setError(result.fields ? undefined : result.error);
        return;
      }
      if (result.data) onSaved(result.data);
      setOpen(false);
    });
  }

  const options = durationOptions(event.slotMinutes, event.dayEndMinutes - event.dayStartMinutes);

  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold">Details</h2>
          <p className="text-sm text-muted">Dates and hours are fixed once created.</p>
        </div>
        {!open && (
          <Button size="sm" variant="secondary" onClick={edit}>
            <PencilIcon /> Edit
          </Button>
        )}
      </div>
      {open && (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field id="edit-title" label="Title" error={fields.title}>
            <Input id="edit-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} {...describedBy("edit-title", fields.title)} />
          </Field>
          <Field id="edit-description" label="Description" optional error={fields.description}>
            <Textarea
              id="edit-description"
              value={description}
              maxLength={1000}
              onChange={(e) => setDescription(e.target.value)}
              {...describedBy("edit-description", fields.description)}
            />
          </Field>
          <Field id="edit-duration" label="Meeting length" error={fields.durationMinutes} hint="Best times are recalculated for this length.">
            <Select
              id="edit-duration"
              value={durationMinutes}
              onChange={(e) => setDuration(Number(e.target.value))}
              {...describedBy("edit-duration", fields.durationMinutes, true)}
            >
              {options.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {formatDuration(minutes)}
                </option>
              ))}
            </Select>
          </Field>
          {error && <Alert tone="error" title={error} />}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" pending={pending}>
              Save details
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
