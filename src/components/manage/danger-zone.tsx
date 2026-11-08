"use client";

import { useState, useTransition } from "react";
import { deleteEventAction } from "@/actions/organizer";
import { forgetRecentEvent } from "@/lib/recent-events";
import { TrashIcon } from "../icons";
import { Button } from "../ui/button";
import { Card } from "../ui/feedback";

export function DangerZone({ adminToken, slug, onDeleted }: { adminToken: string; slug: string; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const result = await deleteEventAction(adminToken);
      if (!result.ok) return setError(result.error);
      forgetRecentEvent(slug);
      onDeleted();
    });
  }

  return (
    <Card className="flex flex-col gap-3 border-danger/25 p-4 sm:p-5">
      <div>
        <h2 className="font-display text-xl font-semibold">Delete event</h2>
        <p className="text-sm text-muted">Removes the event and every response for good. Open pages are notified.</p>
      </div>
      {confirming ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="danger" pending={pending} onClick={remove}>
            <TrashIcon /> Yes, delete forever
          </Button>
          <Button variant="ghost" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <Button variant="danger" className="w-fit" onClick={() => setConfirming(true)}>
          <TrashIcon /> Delete event
        </Button>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </Card>
  );
}
