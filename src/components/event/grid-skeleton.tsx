import { Skeleton } from "../ui/feedback";

export function GridSkeleton({ label = "Loading the calendar…" }: { label?: string }) {
  return (
    <div className="flex flex-col gap-2" aria-busy="true">
      <span className="sr-only">{label}</span>
      <div className="grid grid-cols-[64px_repeat(5,1fr)] gap-1">
        <span />
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="mx-auto h-8 w-10" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-xl" />
    </div>
  );
}
