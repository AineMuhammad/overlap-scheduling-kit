"use client";

import { useEffect } from "react";
import { AlertIcon } from "./icons";
import { Brand } from "./brand";
import { Button, ButtonLink } from "./ui/button";

export function ErrorPanel({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center" role="alert">
      <Brand />
      <span className="grid size-12 place-items-center rounded-full bg-danger-soft text-danger">
        <AlertIcon className="size-6" />
      </span>
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-semibold">Something went wrong</h1>
        <p className="max-w-sm text-muted">We couldn&rsquo;t load this page. It&rsquo;s probably temporary, so please try again.</p>
      </div>
      <div className="flex gap-2">
        <Button onClick={() => retry()}>Try again</Button>
        <ButtonLink href="/" variant="secondary">
          Go home
        </ButtonLink>
      </div>
    </main>
  );
}
