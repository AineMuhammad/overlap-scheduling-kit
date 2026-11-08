"use client";

import { ErrorPanel } from "@/components/error-panel";
import "./globals.css";

/** Catches errors in the root layout itself, so it renders its own <html>. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <ErrorPanel error={error} retry={retry} />
      </body>
    </html>
  );
}
