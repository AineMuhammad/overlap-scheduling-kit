import { SiteHeader } from "../site-header";
import { Skeleton } from "../ui/feedback";
import { GridSkeleton } from "./grid-skeleton";

/** Route-level loading state for the event and manage pages. */
export function RoomSkeleton({ label }: { label: string }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10" aria-busy="true">
        <span className="sr-only">{label}</span>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-10 w-2/3 max-w-md" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-card border border-border bg-surface p-5">
            <GridSkeleton />
          </div>
          <div className="hidden rounded-card border border-border bg-surface p-5 lg:block">
            <GridSkeleton />
          </div>
        </div>
      </main>
    </>
  );
}
