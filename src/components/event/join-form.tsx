"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { joinEventAction } from "@/actions/participant";
import { PaintIcon } from "../icons";
import { Button } from "../ui/button";
import { describedBy, Field, Input } from "../ui/field";

/** Name entry. Joining sets this browser's participant cookie and re-renders the page. */
export function JoinForm({ slug, timeZone }: { slug: string; timeZone: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await joinEventAction(slug, { name, timeZone });
      if (!result.ok) {
        setError(result.fields?.name ?? result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
          <PaintIcon className="size-5" />
        </span>
        <div>
          <h2 className="font-display text-xl font-semibold">Add your availability</h2>
          <p className="text-sm text-muted">Enter your name, then drag across the times that work for you.</p>
        </div>
      </div>
      <Field id="participant-name" label="Your name" error={error}>
        <Input
          id="participant-name"
          name="name"
          autoComplete="name"
          maxLength={60}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Priya S."
          {...describedBy("participant-name", error)}
        />
      </Field>
      <Button type="submit" pending={pending} size="lg">
        Continue
      </Button>
      <p className="text-xs text-muted">No account needed. This browser remembers you so you can come back and edit.</p>
    </form>
  );
}
