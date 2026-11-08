import type { LiveStatus } from "@/hooks/use-live-event";
import { cn } from "@/lib/cn";

const labels: Record<LiveStatus, string> = { connecting: "Connecting…", live: "Live", reconnecting: "Reconnecting…" };

export function LiveIndicator({ status }: { status: LiveStatus }) {
  return (
    <span
      role="status"
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted"
    >
      <span className="relative flex size-2">
        {status === "live" && <span className="absolute inset-0 animate-ping rounded-full bg-success/60" />}
        <span className={cn("relative size-2 rounded-full", status === "live" ? "bg-success" : "bg-warning")} />
      </span>
      {labels[status]}
    </span>
  );
}
